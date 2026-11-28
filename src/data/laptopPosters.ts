import { requireSupabase } from '../lib/supabase'
import { HERO_BUCKET } from './heroPhoneImages'

/**
 * Shared data access for the homepage MacBook (laptop display) posters.
 * Used by the public homepage (published posters only) and by the admin Laptop Display page.
 *
 * SINGLE SOURCE OF TRUTH: public.homepage_promotional_posters - the table the homepage MacBook carousel
 * (components/MacBookPosterCarousel.tsx) and the repository's listBanners() read. The admin page used to write a
 * separate `laptop_posters` table that the public site never read; see
 * supabase/migrations/202611200001_unify_homepage_banners.sql.
 *
 * Images live in the existing storage bucket (HERO_BUCKET) under `homepage-posters/`, the folder that migration
 * 202611100001 already has public-read and admin-write storage policies for. `image_url` holds the bucket path
 * (or a full https URL for rows created before the unification); both are resolved by posterImageUrl().
 */
export const LAPTOP_BUCKET = HERO_BUCKET
export const LAPTOP_TABLE = 'homepage_promotional_posters'
export const LAPTOP_FOLDER = 'homepage-posters'
export const MAX_LAPTOP_POSTERS = 8
export const LAPTOP_COLUMNS = 'id, title, description, image_url, active, publish_status, display_order, updated_at'

export interface LaptopPosterRow {
  id: string
  title: string
  description: string | null
  image_url: string
  active: boolean
  publish_status: 'draft' | 'published' | 'archived'
  display_order: number
  updated_at: string
}

/** The shape the admin Laptop Display page works with (unchanged). `image_path` is the stored image reference. */
export interface LaptopPoster {
  id: string
  title: string
  description: string
  image_path: string
  is_published: boolean
  display_order: number
  updated_at: string
  image_url: string
}

const isUrl = (value: string) => /^https?:\/\//i.test(value)

/** Public URL for a stored poster image reference (bucket path or full URL). */
export function posterImageUrl(value: string): string {
  if (!value) return ''
  if (isUrl(value)) return value
  const path = value.replace(/^\/+/, '').replace(new RegExp(`^${LAPTOP_BUCKET}/`), '')
  return requireSupabase().storage.from(LAPTOP_BUCKET).getPublicUrl(path).data.publicUrl
}

/** Bucket path of a stored image reference, or '' when it points outside this bucket (nothing to delete). */
export function posterStoragePath(value: string): string {
  if (!value) return ''
  if (!isUrl(value)) return value.replace(/^\/+/, '').replace(new RegExp(`^${LAPTOP_BUCKET}/`), '')
  const marker = `/storage/v1/object/public/${LAPTOP_BUCKET}/`
  const at = value.indexOf(marker)
  return at === -1 ? '' : decodeURIComponent(value.slice(at + marker.length).split('?')[0])
}

export const withLaptopUrl = (r: LaptopPosterRow): LaptopPoster => ({
  id: r.id,
  title: r.title,
  description: r.description ?? '',
  image_path: r.image_url,
  is_published: r.active && r.publish_status === 'published',
  display_order: r.display_order,
  updated_at: r.updated_at,
  image_url: posterImageUrl(r.image_url),
})

/** Public homepage: published posters only, in the order set by the admin. RLS also restricts anonymous reads to live rows. */
export async function fetchPublishedLaptopPosters(): Promise<LaptopPoster[]> {
  const { data, error } = await requireSupabase().from(LAPTOP_TABLE).select(LAPTOP_COLUMNS)
    .eq('active', true).eq('publish_status', 'published')
    .order('display_order', { ascending: true }).limit(MAX_LAPTOP_POSTERS)
  if (error) throw new Error(error.message)
  return ((data ?? []) as unknown as LaptopPosterRow[]).map(withLaptopUrl)
}
