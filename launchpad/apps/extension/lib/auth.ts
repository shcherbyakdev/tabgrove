import { ChromeStorageAdapter } from "@launchpad/storage-chrome"
import { SupabaseStorageAdapter, getSupabaseClient } from "@launchpad/storage-supabase"
import type { LaunchpadState } from "@launchpad/shared"
import type { StoreApi } from "zustand/vanilla"

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string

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
    const token = await chrome.identity.getAuthToken({ interactive: true })
    if (!token.token) throw new Error("No token received")

    const supabase = getSupabaseClient(SUPABASE_URL, SUPABASE_ANON_KEY)
    const { data, error } = await supabase.auth.signInWithIdToken({
      provider: "google",
      token: token.token,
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
    const [remoteItems, remoteSpaces] = await Promise.all([
      supabaseAdapter.getItems(),
      supabaseAdapter.getSpaces(),
    ])
    const localItems = state.items
    const localSpaces = state.spaces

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

    await state.swapAdapter(supabaseAdapter)

    state.setAuthState({
      authStatus: "signed_in",
      syncStatus: "idle",
      lastSyncedAt: Date.now(),
      userId: data.user.id,
      userEmail: data.user.email ?? "",
      userAvatar: data.user.user_metadata?.avatar_url,
    })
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

    await state.swapAdapter(chromeAdapter)
    await clearSession()

    const supabase = getSupabaseClient(SUPABASE_URL, SUPABASE_ANON_KEY)
    await supabase.auth.signOut()

    const token = await chrome.identity.getAuthToken({ interactive: false })
    if (token.token) {
      await chrome.identity.removeCachedAuthToken({ token: token.token })
    }

    state.setAuthState({
      authStatus: "signed_out",
      syncStatus: "idle",
      lastSyncedAt: undefined,
      userId: undefined,
      userEmail: undefined,
      userAvatar: undefined,
    })
  } catch (err) {
    console.error("[Launchpad] Sign-out failed:", err)
    state.setAuthState({ authStatus: "error" })
  }
}

export const restoreSession = async (store: StoreApi<LaunchpadState>): Promise<void> => {
  const session = await getStoredSession()
  if (!session) return

  try {
    const supabase = getSupabaseClient(SUPABASE_URL, SUPABASE_ANON_KEY)
    const { error } = await supabase.auth.setSession({
      access_token: session.access_token,
      refresh_token: session.refresh_token,
    })
    if (error) {
      await clearSession()
      return
    }

    // Verify user identity from JWT — never trust stored user_id
    const { data: userData, error: userError } = await supabase.auth.getUser()
    if (userError || !userData.user) {
      await clearSession()
      return
    }

    const verifiedUserId = userData.user.id
    const supabaseAdapter = new SupabaseStorageAdapter(supabase, verifiedUserId)
    await store.getState().swapAdapter(supabaseAdapter)

    store.getState().setAuthState({
      authStatus: "signed_in",
      syncStatus: "idle",
      lastSyncedAt: Date.now(),
      userId: verifiedUserId,
      userEmail: userData.user.email ?? session.email,
      userAvatar: userData.user.user_metadata?.avatar_url ?? session.avatar_url,
    })
  } catch (err) {
    console.error("[Launchpad] Session restore failed:", err)
    await clearSession()
  }
}

export { chromeAdapter }
