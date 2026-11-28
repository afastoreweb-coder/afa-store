/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** "local" (no Supabase, empty local catalogue) or "supabase". See src/config/dataMode.ts. */
  readonly VITE_DATA_MODE?: string
  /** Firebase web-app config (public client values). See .env.example. */
  readonly VITE_FIREBASE_API_KEY?: string
  readonly VITE_FIREBASE_AUTH_DOMAIN?: string
  readonly VITE_FIREBASE_PROJECT_ID?: string
  readonly VITE_FIREBASE_APP_ID?: string
  readonly VITE_FIREBASE_STORAGE_BUCKET?: string
  readonly VITE_FIREBASE_MESSAGING_SENDER_ID?: string
}
