import { getSupabaseClient } from "@launchpad/storage-supabase"
import { getStoredSession } from "./auth"
import type { LaunchpadState } from "@launchpad/shared"
import type { StoreApi } from "zustand/vanilla"

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string
// Belt-and-suspenders guard: even if .env.local accidentally has
// VITE_DEV_MOCK_PAYMENTS=true when building for CWS, import.meta.env.MODE
// is "production" during `pnpm build` and "development" during `pnpm dev`.
// This makes it physically impossible to ship a production artifact with
// the mock code path active — the `false && ...` gets DCE'd by the
// minifier regardless of the env var value.
const DEV_MOCK_PAYMENTS =
  import.meta.env.MODE !== "production" &&
  import.meta.env.VITE_DEV_MOCK_PAYMENTS === "true"

// Defense-in-depth: never open a URL from a billing Edge Function response
// that isn't from Stripe's hosted checkout or billing portal. Guards against
// a supply-chain scenario where *.supabase.co is compromised and returns
// javascript: / data: / attacker-controlled URLs. Normal flow always returns
// these origins.
const ALLOWED_BILLING_ORIGINS = ["https://checkout.stripe.com", "https://billing.stripe.com"]
const isAllowedBillingUrl = (url: unknown): url is string => {
  if (typeof url !== "string") return false
  try {
    const parsed = new URL(url)
    return ALLOWED_BILLING_ORIGINS.some((origin) => `${parsed.protocol}//${parsed.host}` === origin)
  } catch {
    return false
  }
}

/** Dev-mode: directly toggle tier via RPC (bypasses Stripe) */
const devMockSetTier = async (
  tier: "free" | "paid",
  store?: StoreApi<LaunchpadState>,
): Promise<boolean> => {
  const session = await getStoredSession()
  if (!session) {
    console.warn("[Launchpad] Dev mock requires sign-in")
    return false
  }

  const supabase = getSupabaseClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  await supabase.auth.setSession({
    access_token: session.access_token,
    refresh_token: session.refresh_token,
  })

  const { error } = await supabase.rpc("dev_mock_upgrade", { target_tier: tier })
  if (error) {
    console.error("[Launchpad] Dev mock upgrade failed:", error)
    return false
  }

  if (store) {
    store.getState().setAuthState({ userTier: tier })
  }
  console.log(`[Launchpad] Dev mock: tier set to ${tier}`)
  return true
}

export const openUpgradeTab = async (
  interval: "monthly" | "yearly",
  store?: StoreApi<LaunchpadState>,
): Promise<void> => {
  const session = await getStoredSession()
  if (!session) return

  if (DEV_MOCK_PAYMENTS) {
    const confirmed = confirm(
      `[DEV MOCK] Simulate ${interval} subscription upgrade?\n\nThis bypasses Stripe and directly sets your tier to paid.`,
    )
    if (!confirmed) return
    await devMockSetTier("paid", store)
    return
  }

  const supabase = getSupabaseClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  await supabase.auth.setSession({
    access_token: session.access_token,
    refresh_token: session.refresh_token,
  })

  const { data, error } = await supabase.functions.invoke("billing", {
    body: { action: "checkout", interval },
  })
  if (error || !data?.url) {
    console.error("[Launchpad] Failed to create checkout session:", error)
    return
  }
  if (!isAllowedBillingUrl(data.url)) {
    console.error("[Launchpad] Refusing to open non-Stripe URL:", data.url)
    return
  }

  chrome.tabs.create({ url: data.url })
}

export const openBillingPortal = async (
  store?: StoreApi<LaunchpadState>,
): Promise<void> => {
  const session = await getStoredSession()
  if (!session) return

  if (DEV_MOCK_PAYMENTS) {
    const confirmed = confirm(
      "[DEV MOCK] Simulate subscription cancellation?\n\nThis bypasses Stripe and directly sets your tier to free.",
    )
    if (!confirmed) return
    await devMockSetTier("free", store)
    return
  }

  const supabase = getSupabaseClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  await supabase.auth.setSession({
    access_token: session.access_token,
    refresh_token: session.refresh_token,
  })

  const { data, error } = await supabase.functions.invoke("billing", {
    body: { action: "portal" },
  })
  if (error || !data?.url) {
    console.error("[Launchpad] Failed to create billing portal session:", error)
    return
  }
  if (!isAllowedBillingUrl(data.url)) {
    console.error("[Launchpad] Refusing to open non-Stripe URL:", data.url)
    return
  }

  chrome.tabs.create({ url: data.url })
}

export const refreshTier = async (store: StoreApi<LaunchpadState>): Promise<void> => {
  const session = await getStoredSession()
  if (!session) return

  const supabase = getSupabaseClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  await supabase.auth.setSession({
    access_token: session.access_token,
    refresh_token: session.refresh_token,
  })

  // RLS already scopes the query to auth.uid() — don't trust the locally
  // stored user_id. Omitting the .eq filter lets Postgres return the one
  // row belonging to the authenticated user, verified via JWT.
  const { data, error } = await supabase
    .from("profiles")
    .select("tier")
    .single()

  if (error) {
    console.error("[Launchpad] refreshTier failed:", error)
    return
  }

  const tier: "free" | "paid" = data?.tier === "paid" ? "paid" : "free"
  store.getState().setAuthState({ userTier: tier })
}
