import { getSupabaseClient } from "@launchpad/storage-supabase"
import { getStoredSession } from "./auth"
import type { LaunchpadState } from "@launchpad/shared"
import type { StoreApi } from "zustand/vanilla"

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string

export const openUpgradeTab = async (interval: "monthly" | "yearly"): Promise<void> => {
  const session = await getStoredSession()
  if (!session) return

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

  chrome.tabs.create({ url: data.url })
}

export const openBillingPortal = async (): Promise<void> => {
  const session = await getStoredSession()
  if (!session) return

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

  const { data } = await supabase
    .from("profiles")
    .select("tier")
    .eq("id", session.user_id)
    .single()

  const tier: "free" | "paid" = data?.tier === "paid" ? "paid" : "free"
  store.getState().setAuthState({ userTier: tier })
}
