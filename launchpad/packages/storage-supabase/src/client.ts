import { createClient, type SupabaseClient } from "@supabase/supabase-js"

let client: SupabaseClient | null = null

// Public anon key — safe to expose in client code. RLS protects data.
// Never use the service role key here.
export const getSupabaseClient = (url: string, anonKey: string): SupabaseClient => {
  if (!url || !anonKey || url === "undefined" || anonKey === "undefined") {
    throw new Error(
      "[Launchpad] Missing Supabase credentials. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env.local",
    )
  }
  if (!client) {
    client = createClient(url, anonKey, {
      auth: {
        autoRefreshToken: true,
        persistSession: false,
      },
    })
  }
  return client
}
