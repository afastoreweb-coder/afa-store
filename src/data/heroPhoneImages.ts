import { useEffect, useState } from 'react'
import { getSupabase } from '../lib/supabase'

/**
 * Public read access to the five hero phone images (table `homepage_hero_slots`, files in the existing storage bucket).
 * Used by the homepage Hero AND by the admin Live Preview, so both show exactly what is saved.
 */
export type HeroPositionKey = 'center' | 'left_1' | 'left_2' | 'right_1' | 'right_2'
export const HERO_POSITIONS: { key: HeroPositionKey; label: string }[] = [
  { key: 'center', label: 'Center Phone (Main)' },
  { key: 'left_1', label: 'Left 1' },
  { key: 'left_2', label: 'Left 2 (Far)' },
  { key: 'right_1', label: 'Right 1' },
  { key: 'right_2', label: 'Right 2 (Far)' },
]
export const HERO_BUCKET = import.meta.env.VITE_SUPABASE_RENDER_BUCKET || 'product-images'

/**
 * Source of truth: `public.homepage_hero_slots` (the same rows the public homepage reads in data/repository.ts).
 * `position` 0-4 is the order of the homepage carousel. The carousel centres index 0 on load, then index 1 and 2 sit to
 * its right and index 3 and 4 wrap round to its left (PhoneCarousel.offsetOf), so:
 *   0 -> center, 1 -> right_1, 2 -> right_2, 3 -> left_2 (far), 4 -> left_1
 */
export const HERO_SLOT_POSITION: Record<HeroPositionKey, number> = { center: 0, right_1: 1, right_2: 2, left_2: 3, left_1: 4 }
const KEY_BY_POSITION = Object.fromEntries(Object.entries(HERO_SLOT_POSITION).map(([k, v]) => [v, k])) as Record<number, HeroPositionKey>

export interface HeroPhoneRecord {
  /** homepage_hero_slots.id */
  id: string
  position_key: HeroPositionKey
  /** homepage_hero_slots.position (0-4) */
  position: number
  /** Raw stored value of homepage_hero_slots.image_url (full URL or storage path); NULL = Missing. */
  raw_image: string | null
  /** Storage path inside HERO_BUCKET when the stored image lives in our bucket, else null. */
  image_path: string | null
  /** Public URL to display, or null when the slot has no image. */
  image_url: string | null
}
/** position -> public URL, or null when no image is saved yet (the homepage then keeps its existing bundled image). */
export type HeroImages = Record<HeroPositionKey, string | null>

const EMPTY: HeroImages = { center: null, left_1: null, left_2: null, right_1: null, right_2: null }
const CHANGED = 'afa:hero-phones-changed'

/** Resolves a stored image_url (full URL or bucket path) to a public URL; same rules as the homepage (repository.ts imageUrl). */
export function heroImageUrl(value: string | null | undefined): string | null {
  const v = (value ?? '').trim()
  if (!v) return null
  if (/^https?:\/\//i.test(v) || (v.startsWith('/') && !v.startsWith('//'))) return v
  const supabase = getSupabase()
  if (!supabase) return null
  const path = v.replace(/^\/+/, '').replace(new RegExp(`^${HERO_BUCKET}/`), '')
  return supabase.storage.from(HERO_BUCKET).getPublicUrl(path).data.publicUrl
}

/** Storage path (inside HERO_BUCKET) of an image this dashboard uploaded, else null. Only such files may ever be deleted. */
export function heroStoragePath(value: string | null | undefined): string | null {
  const v = (value ?? '').trim()
  if (!v) return null
  const marker = `/storage/v1/object/public/${HERO_BUCKET}/`
  const i = v.indexOf(marker)
  const path = i >= 0 ? decodeURIComponent(v.slice(i + marker.length).split('?')[0]) : /^https?:\/\//i.test(v) ? '' : v.replace(/^\/+/, '').replace(new RegExp(`^${HERO_BUCKET}/`), '')
  return path.startsWith('hero/') ? path : null
}

const SLOT_COLUMNS = 'id, position, image_url, is_active'

export function toHeroRecord(r: { id: string; position: number; image_url: string | null }): HeroPhoneRecord | null {
  const key = KEY_BY_POSITION[r.position]
  if (!key) return null
  return { id: r.id, position_key: key, position: r.position, raw_image: r.image_url, image_path: heroStoragePath(r.image_url), image_url: heroImageUrl(r.image_url) }
}

export async function fetchHeroPhones(): Promise<HeroPhoneRecord[]> {
  const supabase = getSupabase()
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data, error } = await supabase.from('homepage_hero_slots').select(SLOT_COLUMNS).in('position', [0, 1, 2, 3, 4]).order('position', { ascending: true })
  if (error) throw new Error(error.message || 'Could not load hero images.')
  return (data ?? []).map((r) => toHeroRecord(r as { id: string; position: number; image_url: string | null })).filter((r): r is HeroPhoneRecord => r !== null)
}

/** Tells every mounted homepage hero (same tab or other tabs) to reload its images. Called after an admin save. */
export function invalidateHeroPhones() {
  try { window.dispatchEvent(new Event(CHANGED)) } catch { /* non-browser */ }
  try { window.localStorage.setItem(CHANGED, String(Date.now())) } catch { /* storage blocked */ }
}

/**
 * Homepage hook:  const hero = useHeroPhones();  <img src={hero.center ?? centerFallbackImg} />
 * Always re-fetches on mount (no persistent cache), so a refresh never shows an old image.
 */
export function useHeroPhones(): HeroImages {
  const [images, setImages] = useState<HeroImages>(EMPTY)
  useEffect(() => {
    let alive = true
    const load = () => fetchHeroPhones().then((rows) => {
      if (!alive) return
      const next = { ...EMPTY }
      for (const r of rows) next[r.position_key] = r.image_url
      setImages(next)
    }).catch(() => { /* keep whatever is showing; the homepage falls back to its existing images */ })
    void load()
    const onStorage = (e: StorageEvent) => { if (e.key === CHANGED) void load() }
    window.addEventListener(CHANGED, load)
    window.addEventListener('storage', onStorage)
    return () => { alive = false; window.removeEventListener(CHANGED, load); window.removeEventListener('storage', onStorage) }
  }, [])
  return images
}
