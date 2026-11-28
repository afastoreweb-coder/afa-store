
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseKey)

const AUTH_STORAGE_MODE_KEY = 'afa-auth-storage-mode'

const authStorage = {
  getItem(key: string) {
    const remember = localStorage.getItem(AUTH_STORAGE_MODE_KEY) !== 'session'
    return (remember ? localStorage : sessionStorage).getItem(key)
  },
  setItem(key: string, value: string) {
    const remember = localStorage.getItem(AUTH_STORAGE_MODE_KEY) !== 'session'
    ;(remember ? localStorage : sessionStorage).setItem(key, value)
  },
  removeItem(key: string) {
    localStorage.removeItem(key)
    sessionStorage.removeItem(key)
  },
}

export function setAuthRememberPreference(remember: boolean) {
  localStorage.setItem(AUTH_STORAGE_MODE_KEY, remember ? 'local' : 'session')
}

let client: SupabaseClient | null = null

export function getSupabase(): SupabaseClient | null {
  if (!isSupabaseConfigured) return null

  if (!client) {
    client = createClient(supabaseUrl, supabaseKey, {
      auth: {
        storage: authStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: true,
      },
    })
  }

  return client
}

export function requireSupabase(): SupabaseClient {
  const supabase = getSupabase()

  if (!supabase) {
    throw new Error('Supabase environment variables are missing.')
  }

  return supabase
}

export function getRenderUrl(path?: string): string | null {
  if (!path) return null

  if (path.startsWith('http://') || path.startsWith('https://')) return path
  if (path.startsWith('/') && !path.startsWith('//')) return path

  return null
}

export const heroBgUrl =
  import.meta.env.VITE_SUPABASE_HERO_BG || null
