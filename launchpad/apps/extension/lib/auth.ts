import { ChromeStorageAdapter } from "@launchpad/storage-chrome"
import { SupabaseStorageAdapter, getSupabaseClient, SupabaseScreenshotStorage } from "@launchpad/storage-supabase"
import type { LaunchpadState } from "@launchpad/shared"
import type { StoreApi } from "zustand/vanilla"

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string
const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID as string

const SESSION_KEY = "launchpad_supabase_session"

interface StoredSession {
  access_token: string
  refresh_token: string
  user_id: string
  email: string
  avatar_url?: string
}

const chromeAdapter = new ChromeStorageAdapter()

export const getStoredSession = async (): Promise<StoredSession | null> => {
  const result = await chrome.storage.local.get([SESSION_KEY])
  return (result[SESSION_KEY] as StoredSession) ?? null
}

const saveSession = async (session: StoredSession): Promise<void> => {
  await chrome.storage.local.set({ [SESSION_KEY]: session })
}

const clearSession = async (): Promise<void> => {
  await chrome.storage.local.remove([SESSION_KEY])
}

export const signIn = async (store: StoreApi<LaunchpadState>): Promise<void> => {
  const state = store.getState()
  state.setAuthState({ authStatus: "signing_in" })

  try {
    // Use launchWebAuthFlow to get a Google ID token (not getAuthToken which returns access token)
    const redirectUrl = chrome.identity.getRedirectURL()
    const rawNonce = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join("")
    // Supabase compares sha256(rawNonce) against the nonce claim in the ID token,
    // so we must send the hash to Google and the raw value to Supabase
    const encoder = new TextEncoder()
    const hashBuffer = await crypto.subtle.digest("SHA-256", encoder.encode(rawNonce))
    const hashedNonce = [...new Uint8Array(hashBuffer)].map((b) => b.toString(16).padStart(2, "0")).join("")
    const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth")
    authUrl.searchParams.set("client_id", GOOGLE_CLIENT_ID)
    authUrl.searchParams.set("response_type", "id_token")
    authUrl.searchParams.set("redirect_uri", redirectUrl)
    authUrl.searchParams.set("scope", "openid email profile")
    authUrl.searchParams.set("nonce", hashedNonce)
    authUrl.searchParams.set("prompt", "consent")

    const responseUrl = await chrome.identity.launchWebAuthFlow({
      url: authUrl.toString(),
      interactive: true,
    })
    if (!responseUrl) throw new Error("No response from auth flow")

    // Extract ID token from URL fragment (#id_token=...)
    const fragment = new URL(responseUrl).hash.substring(1)
    const params = new URLSearchParams(fragment)
    const idToken = params.get("id_token")
    if (!idToken) throw new Error("No ID token in response")

    const supabase = getSupabaseClient(SUPABASE_URL, SUPABASE_ANON_KEY)
    const { data, error } = await supabase.auth.signInWithIdToken({
      provider: "google",
      token: idToken,
      nonce: rawNonce,
    })
    if (error || !data.session || !data.user) throw error ?? new Error("Sign-in failed")

    const session: StoredSession = {
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token,
      user_id: data.user.id,
      email: data.user.email ?? "",
      avatar_url: data.user.user_metadata?.avatar_url,
    }
    await saveSession(session)

    const supabaseAdapter = new SupabaseStorageAdapter(supabase, data.user.id)
    const supabaseScreenshots = new SupabaseScreenshotStorage(supabase, data.user.id)
    const [remoteItems, remoteSpaces] = await Promise.all([
      supabaseAdapter.getItems(),
      supabaseAdapter.getSpaces(),
    ])
    // Backfill missing fields for spaces/items created before sync was added
    const localSpaces = state.spaces.map((s, i) => ({
      ...s,
      sortOrder: s.sortOrder ?? i,
      updatedAt: s.updatedAt ?? s.createdAt,
    }))
    const localItems = state.items.map((item) => ({
      ...item,
      updatedAt: item.updatedAt ?? item.createdAt,
    }))

    const remoteHasData = remoteItems.length > 0 || remoteSpaces.length > 0
    const localHasData = localItems.length > 0 || localSpaces.length > 0

    if (!remoteHasData && localHasData) {
      // Migrate local data to Supabase — rollback on partial failure
      try {
        await supabaseAdapter.setSpaces(localSpaces)
        await supabaseAdapter.setItems(localItems)
        await supabaseAdapter.setUser(state.user)
      } catch (migrationErr) {
        // Clean up partial upload to prevent corrupted state on next sign-in
        console.error("[Launchpad] Migration failed, rolling back:", migrationErr)
        try {
          const uploadedItems = await supabaseAdapter.getItems()
          for (const item of uploadedItems) {
            await supabaseAdapter.deleteItem(item.id)
          }
          const uploadedSpaces = await supabaseAdapter.getSpaces()
          for (const space of uploadedSpaces) {
            await supabaseAdapter.deleteSpace(space.id)
          }
        } catch {
          // Best-effort cleanup
        }
        state.setAuthState({ authStatus: "error" })
        return
      }
    }

    await state.swapAdapter(supabaseAdapter, supabaseScreenshots)

    state.setAuthState({
      authStatus: "signed_in",
      syncStatus: "idle",
      lastSyncedAt: Date.now(),
      userId: data.user.id,
      userEmail: data.user.email ?? "",
      userAvatar: data.user.user_metadata?.avatar_url,
    })

    // Close the missed-signal window (see restoreSession for rationale)
    state.hydrate().catch((err) =>
      console.error("[Launchpad] Post-signin hydrate failed:", err),
    )
  } catch (err) {
    console.error("[Launchpad] Sign-in failed:", err)
    state.setAuthState({ authStatus: "error" })
  }
}

export const signOut = async (store: StoreApi<LaunchpadState>): Promise<void> => {
  const state = store.getState()

  try {
    chromeAdapter.writeCacheOnly({
      items: state.items,
      spaces: state.spaces,
      user: state.user,
    })

    await state.swapAdapter(chromeAdapter, null)
    await clearSession()

    const supabase = getSupabaseClient(SUPABASE_URL, SUPABASE_ANON_KEY)
    await supabase.auth.signOut()

    state.setAuthState({
      authStatus: "signed_out",
      syncStatus: "idle",
      lastSyncedAt: undefined,
      userId: undefined,
      userEmail: undefined,
      userAvatar: undefined,
      userTier: "free",
    })
  } catch (err) {
    console.error("[Launchpad] Sign-out failed:", err)
    state.setAuthState({ authStatus: "error" })
  }
}

export const restoreSession = async (store: StoreApi<LaunchpadState>): Promise<void> => {
  const session = await getStoredSession()
  if (!session) {
    store.getState().setAuthState({ authStatus: "signed_out" })
    return
  }

  try {
    const supabase = getSupabaseClient(SUPABASE_URL, SUPABASE_ANON_KEY)
    const { error } = await supabase.auth.setSession({
      access_token: session.access_token,
      refresh_token: session.refresh_token,
    })
    if (error) {
      await clearSession()
      store.getState().setAuthState({ authStatus: "signed_out" })
      return
    }

    // Verify user identity from JWT — never trust stored user_id
    const { data: userData, error: userError } = await supabase.auth.getUser()
    if (userError || !userData.user) {
      await clearSession()
      store.getState().setAuthState({ authStatus: "signed_out" })
      return
    }

    const verifiedUserId = userData.user.id
    const supabaseAdapter = new SupabaseStorageAdapter(supabase, verifiedUserId)
    const supabaseScreenshots = new SupabaseScreenshotStorage(supabase, verifiedUserId)
    await store.getState().swapAdapter(supabaseAdapter, supabaseScreenshots)

    store.getState().setAuthState({
      authStatus: "signed_in",
      syncStatus: "idle",
      lastSyncedAt: Date.now(),
      userId: verifiedUserId,
      userEmail: userData.user.email ?? "",
      userAvatar: userData.user.user_metadata?.avatar_url,
    })

    // Close the missed-signal window: sync signals arriving between swapAdapter's
    // lock release and authStatus transitioning to "signed_in" are dropped by the
    // newtab's syncListener guard. Hydrate once more to pick up any writes that
    // landed during that gap (e.g., a space just created by the popup).
    store.getState().hydrate().catch((err) =>
      console.error("[Launchpad] Post-signin hydrate failed:", err),
    )
  } catch (err) {
    console.error("[Launchpad] Session restore failed:", err)
    await clearSession()
    store.getState().setAuthState({ authStatus: "signed_out" })
  }
}

export { chromeAdapter }
