import { getSupabase } from './supabase'

/**
 * ONE place that turns whatever is stored in the database into an image URL, used by the admin dashboard AND the public site,
 * so the same stored value always produces the same URL in both.
 *
 * Stored values we accept (nothing is rewritten in the database):
 *  - a full http(s) URL            -> used exactly as it is (never converted again)
 *  - a data: / blob: URL           -> used as it is
 *  - "//host/..."                  -> https is added
 *  - "/products/x.png"             -> a file served by the site itself, used as it is
 *  - "products/abc/x.jpg", "product-images/products/abc/x.jpg", "/storage/v1/object/public/<bucket>/..." -> a Storage path in the
 *    existing bucket, converted to its public URL (the public URL needs only the anon client, no service-role key)
 *  - empty text, "null", "undefined", non-strings -> no image (null), so callers show their placeholder, never a broken icon
 */
export const PRODUCT_IMAGE_BUCKET: string = import.meta.env.VITE_SUPABASE_RENDER_BUCKET || 'product-images'

const EMPTY = new Set(['', 'null', 'undefined', 'none', 'n/a', '#'])

export function resolveImageUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const raw = value.trim()
  if (EMPTY.has(raw.toLowerCase())) return null
  if (/^https?:\/\//i.test(raw) || /^(data|blob):/i.test(raw)) return raw
  if (raw.startsWith('//')) return `https:${raw}`
  if (raw.startsWith('/') && !/^\/storage\/v1\/object\//.test(raw)) return raw

  let path = raw.replace(/^\/?storage\/v1\/object\/(?:public\/)?/, '').replace(/^\/+/, '')
  for (const bucket of new Set([PRODUCT_IMAGE_BUCKET, 'product-images'])) {
    if (path.startsWith(`${bucket}/`)) { path = path.slice(bucket.length + 1); break }
  }
  if (!path) return null
  const supabase = getSupabase()
  if (!supabase) return null // local mode: a bare storage path cannot be resolved without Supabase
  return supabase.storage.from(PRODUCT_IMAGE_BUCKET).getPublicUrl(path).data.publicUrl || null
}

/** Reads a stored gallery (jsonb array of strings, or of {src|url|image_url} objects, or a JSON string) into resolved URLs. */
export function resolveGallery(value: unknown): string[] {
  let list: unknown = value
  if (typeof list === 'string') {
    const t = list.trim()
    if (t.startsWith('[')) { try { list = JSON.parse(t) } catch { list = [t] } } else list = t ? [t] : []
  }
  if (!Array.isArray(list)) return []
  const out: string[] = []
  for (const item of list) {
    const raw = typeof item === 'string' ? item : item && typeof item === 'object' ? ((item as Record<string, unknown>).src ?? (item as Record<string, unknown>).url ?? (item as Record<string, unknown>).image_url) : null
    const url = resolveImageUrl(raw)
    if (url && !out.includes(url)) out.push(url)
  }
  return out
}

/**
 * The complete image list of a `products` row: main_image_url first, then the rest of `images`, de-duplicated.
 * gallery[0] is the main image. This is the single rule both interfaces use.
 */
export function productGallery(row: { main_image_url?: unknown; images?: unknown }): string[] {
  const main = resolveImageUrl(row.main_image_url)
  const rest = resolveGallery(row.images)
  return main ? [main, ...rest.filter((u) => u !== main)] : rest
}
