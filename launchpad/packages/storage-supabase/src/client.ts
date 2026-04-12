import { createClient, type SupabaseClient } from "@supabase/supabase-js"

let client: SupabaseClient | null = null
let clientUrl: string | null = null

// Public anon key — safe to expose in client code. RLS protects data.
// Never use the service role key here.
export const getSupabaseClient = (url: string, anonKey: string): SupabaseClient => {
  if (!url || !anonKey || url === "undefined" || anonKey === "undefined") {
    throw new Error(
      "[Launchpad] Missing Supabase credentials. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env.local",
    )
  }
  // Recreate client if URL changed (e.g., switching between local and production)
  if (!client || clientUrl !== url) {
    client = createClient(url, anonKey, {
      auth: {
        autoRefreshToken: true,
        persistSession: false,
      },
    })
    clientUrl = url
  }
  return client
}
