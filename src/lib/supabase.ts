import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
const bucket = (import.meta.env.VITE_SUPABASE_RENDER_BUCKET as string | undefined) ?? 'phone-renders'

export const isSupabaseConfigured = Boolean(url && key)

export const supabase = createClient(url ?? 'http://localhost:54321', key ?? 'public-anon-key')

/** Public URL of a product render stored in Supabase Storage. */
export function getRenderUrl(path?: string): string | null {
  if (!path) return null
  // Local file in /public (e.g. "/phones/iphone-18-pro.png") or a full https:// URL: use as-is.
  if (path.startsWith('/') || path.startsWith('http')) return path
  if (!isSupabaseConfigured) return null
  return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl
}

/**
 * Hero background (cinematic space image) already uploaded to Supabase Storage.
 * Defaults to the same bucket as the renders (VITE_SUPABASE_RENDER_BUCKET) and the file name
 * "istore-hero-space-bg.png". Set VITE_SUPABASE_HERO_BG to a different path or a full public URL if needed.
 */
const heroBgFile = (import.meta.env.VITE_SUPABASE_HERO_BG as string | undefined) ?? 'istore-hero-space-bg.png'
export const heroBgUrl: string | null = getRenderUrl(heroBgFile)
