import { getSupabaseClient } from "@tabgrove/storage-supabase"
import { getStoredSession } from "./auth"
import type { TabgroveState } from "@tabgrove/shared"
import type { StoreApi } from "zustand/vanilla"

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string

export const refreshTier = async (store: StoreApi<TabgroveState>): Promise<void> => {
  const session = await getStoredSession()
  if (!session) return

  const supabase = getSupabaseClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  await supabase.auth.setSession({
    access_token: session.access_token,
    refresh_token: session.refresh_token,
  })

  const { data, error } = await supabase
    .from("profiles")
    .select("tier")
    .single()

  if (error) {
    console.error("[Tabgrove] refreshTier failed:", error)
    return
  }

  const tier: "free" | "paid" = data?.tier === "paid" ? "paid" : "free"
  store.getState().setAuthState({ userTier: tier })
}
