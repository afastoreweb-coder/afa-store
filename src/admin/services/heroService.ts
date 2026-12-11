import { requireSupabase } from '../../lib/supabase'
import { fetchHeroPhones, HERO_BUCKET, HERO_SLOT_POSITION, heroStoragePath, invalidateHeroPhones, toHeroRecord } from '../../data/heroPhoneImages'
import type { HeroPhoneRecord } from '../../data/heroPhoneImages'
import { releaseMedia } from './contentDeletion'

/**
 * Admin data access for Hero Section Management. Only ever UPDATES `image_url` of the five existing rows of `homepage_hero_slots` (the table the public homepage reads).
 * Authorisation is enforced by Row Level Security / Storage policies (policies on homepage_hero_slots and the `hero/` folder of the existing product-images bucket);
 * the UI gate (AdminGate) is only a convenience. No service-role key is used anywhere in the frontend.
 */

export const HERO_MAX_BYTES = 8 * 1024 * 1024
export const HERO_TYPES = ['image/png', 'image/webp']
const EXT: Record<string, string> = { 'image/png': 'png', 'image/webp': 'webp' }

export interface HeroFileCheck { width: number; height: number; transparent: boolean | null }

export const listHeroPhones = (): Promise<HeroPhoneRecord[]> => fetchHeroPhones()

/** Throws a user-readable error for a bad file; otherwise reports dimensions and whether transparency was detected. */
export async function validateHeroFile(file: File): Promise<HeroFileCheck> {
  if (!HERO_TYPES.includes(file.type)) throw new Error('Unsupported file type. Use a transparent PNG (recommended) or a WebP image.')
  if (file.size === 0) throw new Error('This file is empty.')
  if (file.size > HERO_MAX_BYTES) throw new Error(`Image is too large (${(file.size / 1048576).toFixed(1)} MB). The maximum is ${HERO_MAX_BYTES / 1048576} MB.`)
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image()
      i.onload = () => resolve(i)
      i.onerror = () => reject(new Error('This file could not be read as an image. It may be corrupted.'))
      i.src = url
    })
    let transparent: boolean | null = null
    try { // sample the four corners at 1/8 scale: a transparent render has alpha 0 there
      const w = Math.max(8, Math.round(img.naturalWidth / 8)), h = Math.max(8, Math.round(img.naturalHeight / 8))
      const c = document.createElement('canvas'); c.width = w; c.height = h
      const ctx = c.getContext('2d', { willReadFrequently: true })
      if (ctx) {
        ctx.drawImage(img, 0, 0, w, h)
        const px = [[0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1]].map(([x, y]) => ctx.getImageData(x, y, 1, 1).data[3])
        transparent = px.some((a) => a < 250)
      }
    } catch { /* canvas blocked: leave unknown */ }
    return { width: img.naturalWidth, height: img.naturalHeight, transparent }
  } finally { URL.revokeObjectURL(url) }
}

/** Uploads with real progress (supabase-js has no progress hook) using the signed-in user's own access token. */
async function uploadWithProgress(path: string, file: File, onProgress: (pct: number) => void): Promise<void> {
  const supabase = requireSupabase()
  const base = import.meta.env.VITE_SUPABASE_URL as string | undefined
  const anon = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
  const { data: sess } = await supabase.auth.getSession()
  const token = sess.session?.access_token
  if (!token) throw new Error('Your session has expired. Sign in again to continue.')
  if (!base || !anon) { // fallback without progress
    const { error } = await supabase.storage.from(HERO_BUCKET).upload(path, file, { contentType: file.type, upsert: false, cacheControl: '31536000' })
    if (error) throw new Error(error.message || 'Upload failed.')
    onProgress(100); return
  }
  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', `${base.replace(/\/$/, '')}/storage/v1/object/${HERO_BUCKET}/${path.split('/').map(encodeURIComponent).join('/')}`)
    xhr.setRequestHeader('Authorization', `Bearer ${token}`)
    xhr.setRequestHeader('apikey', anon)
    xhr.setRequestHeader('Content-Type', file.type)
    xhr.setRequestHeader('cache-control', 'max-age=31536000')
    xhr.setRequestHeader('x-upsert', 'false')
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) onProgress(Math.min(99, Math.round((e.loaded / e.total) * 100))) }
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) { onProgress(100); resolve(); return }
      let msg = ''
      try { msg = JSON.parse(xhr.responseText)?.message ?? '' } catch { /* not json */ }
      reject(new Error(xhr.status === 401 || xhr.status === 403 ? 'You are not authorised to upload hero images.' : msg || `Upload failed (HTTP ${xhr.status}).`))
    }
    xhr.onerror = () => reject(new Error('Network error while uploading. Check your connection and try again.'))
    xhr.onabort = () => reject(new Error('Upload cancelled.'))
    xhr.send(file)
  })
}

/**
 * Replaces the image of ONE position.
 *   1. upload the new file to a fresh unique path in the existing bucket (the old image is untouched)
 *   2. update that slot's image_url (matched by its row id AND position)
 *   3. only after the row update succeeds, delete the old file, and only if it is a file this dashboard uploaded (hero/ folder)
 * If step 1 or 2 fails, the existing image keeps working; a half-uploaded new file is cleaned up.
 */
export async function replaceHeroPhone(
  record: HeroPhoneRecord, file: File, onProgress: (pct: number) => void,
): Promise<HeroPhoneRecord> {
  const supabase = requireSupabase()
  const position = record.position_key
  if (HERO_SLOT_POSITION[position] !== record.position) throw new Error('This hero position is not set up correctly. Refresh the page.')
  const rand = Math.random().toString(36).slice(2, 8)
  const newPath = `hero/${position}/${Date.now()}-${rand}.${EXT[file.type]}`

  await uploadWithProgress(newPath, file, onProgress)

  const newUrl = supabase.storage.from(HERO_BUCKET).getPublicUrl(newPath).data.publicUrl
  const { data, error } = await supabase.from('homepage_hero_slots').update({ image_url: newUrl }).eq('id', record.id).eq('position', record.position).select('id, position, image_url')
  if (error || !data || data.length !== 1) {
    // RLS rejects non-admin updates silently (0 rows), so "no row returned" is treated as a permission failure.
    await supabase.storage.from(HERO_BUCKET).remove([newPath]).catch(() => undefined)
    throw new Error(error?.message || 'The image was uploaded but could not be saved. You may not have permission to change hero images. The existing image was kept.')
  }

  const oldPath = heroStoragePath(record.raw_image)
  if (oldPath && oldPath !== newPath) await releaseMedia([{ value: oldPath, bucket: HERO_BUCKET }])
  invalidateHeroPhones()
  const saved = toHeroRecord(data[0] as { id: string; position: number; image_url: string | null })
  if (!saved) throw new Error('Saved, but the updated record could not be reloaded. Refresh the page.')
  return saved
}
