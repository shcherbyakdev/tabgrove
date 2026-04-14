// Vite env types (WXT uses Vite internally but doesn't expose types for standalone tsc)
interface ImportMetaEnv {
  readonly MODE: "development" | "production"
  readonly VITE_SUPABASE_URL: string
  readonly VITE_SUPABASE_ANON_KEY: string
  readonly VITE_GOOGLE_CLIENT_ID: string
  readonly VITE_DEV_MOCK_PAYMENTS?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

// WXT auto-globals (generated at build time by WXT, not available to tsc --noEmit)
declare function defineBackground(fn: () => void): { main: () => void }
