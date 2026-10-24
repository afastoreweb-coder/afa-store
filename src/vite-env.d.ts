/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** "local" (no Supabase, empty local catalogue) or "supabase". See src/config/dataMode.ts. */
  readonly VITE_DATA_MODE?: string
}
