import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { DATA_MODE } from '../config/dataMode'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
const bucket = (import.meta.env.VITE_SUPABASE_RENDER_BUCKET as string | undefined) ?? 'phone-renders'

/** True only in 'supabase' data mode AND when both keys are present. In local mode this is always false. */
export const isSupabaseConfigured = DATA_MODE === 'supabase' && Boolean(url && key)

let client: SupabaseClient | null = null

/**
 * The Supabase client, created on first use. Returns null in local mode or when the keys are missing, so nothing is
 * initialised and no request can be made. Always handle the null (or use requireSupabase for code that needs it).
 */
export function getSupabase(): SupabaseClient | null {
  if (!isSupabaseConfigured) return null
  if (!client) client = createClient(url as string, key as string)
  return client
}

/** For code that cannot work without Supabase: throws a readable error instead of returning null. */
export function requireSupabase(): SupabaseClient {
  const c = getSupabase()
  if (!c) {
    throw new Error(
      DATA_MODE === 'local'
        ? 'Local development mode: Supabase is switched off (VITE_DATA_MODE=local).'
        : 'Supabase is not configured (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY are missing).',
    )
  }
  return c
}

/** Public URL of a product render stored in Supabase Storage. */
export function getRenderUrl(path?: string): string | null {
  if (!path) return null
  // Local file in /public (e.g. "/phones/iphone-18-pro.png") or a full https:// URL: use as-is.
  if (path.startsWith('/') || path.startsWith('http')) return path
  const c = getSupabase()
  if (!c) return null
  return c.storage.from(bucket).getPublicUrl(path).data.publicUrl
}

/**
 * Hero background (cinematic space image) already uploaded to Supabase Storage.
 * Defaults to the same bucket as the renders (VITE_SUPABASE_RENDER_BUCKET) and the file name
 * "istore-hero-space-bg.png". Set VITE_SUPABASE_HERO_BG to a different path or a full public URL if needed.
 */
const heroBgFile = (import.meta.env.VITE_SUPABASE_HERO_BG as string | undefined) ?? 'istore-hero-space-bg.png'
export const heroBgUrl: string | null = getRenderUrl(heroBgFile)
