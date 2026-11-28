import { requireSupabase } from '../../lib/supabase'
import { LAPTOP_BUCKET, LAPTOP_COLUMNS, LAPTOP_FOLDER, LAPTOP_TABLE, MAX_LAPTOP_POSTERS, posterStoragePath, withLaptopUrl } from '../../data/laptopPosters'
import type { LaptopPoster, LaptopPosterRow } from '../../data/laptopPosters'

/**
 * Admin data access for Laptop Display Management. Authorisation is enforced by Row Level Security and Storage policies
 * (supabase/migrations/202611100001_homepage_promotional_posters.sql and 202611200001_unify_homepage_banners.sql); AdminGate is only a convenience. No service-role key is used.
 */

export const LAPTOP_MAX_BYTES = 8 * 1024 * 1024
export const LAPTOP_TYPES = ['image/png', 'image/jpeg']
const EXT: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg' }
const RATIO = 16 / 9
const NO_PERMISSION = 'You may not have permission to change laptop posters.'

export interface LaptopFileCheck { width: number; height: number }

export async function listLaptopPosters(): Promise<LaptopPoster[]> {
  const { data, error } = await requireSupabase().from(LAPTOP_TABLE).select(LAPTOP_COLUMNS).order('display_order', { ascending: true })
  if (error) throw new Error(error.message)
  return ((data ?? []) as unknown as LaptopPosterRow[]).map(withLaptopUrl)
}

/** Throws a user-readable error: PNG/JPG only, max 8 MB, 16:9 (within 3%), at least 1280 x 720. */
export async function validateLaptopFile(file: File): Promise<LaptopFileCheck> {
  if (!LAPTOP_TYPES.includes(file.type)) throw new Error('Unsupported file type. Use a PNG or JPG image.')
  if (file.size === 0) throw new Error('This file is empty.')
  if (file.size > LAPTOP_MAX_BYTES) throw new Error(`Image is too large (${(file.size / 1048576).toFixed(1)} MB). The maximum is ${LAPTOP_MAX_BYTES / 1048576} MB.`)
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image()
      i.onload = () => resolve(i)
      i.onerror = () => reject(new Error('This file could not be read as an image. It may be corrupted.'))
      i.src = url
    })
    const w = img.naturalWidth, h = img.naturalHeight
    if (Math.abs(w / h - RATIO) / RATIO > 0.03) throw new Error(`Image is ${w} × ${h}px. Posters must be 16:9 (recommended 1920 × 1080).`)
    if (w < 1280) throw new Error(`Image is too small (${w} × ${h}px). Use at least 1280 × 720px (recommended 1920 × 1080).`)
    return { width: w, height: h }
  } finally { URL.revokeObjectURL(url) }
}

/** Uploads with real progress using the signed-in user's own access token. */
async function uploadWithProgress(path: string, file: File, onProgress: (pct: number) => void): Promise<void> {
  const supabase = requireSupabase()
  const base = import.meta.env.VITE_SUPABASE_URL as string | undefined
  const anon = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
  const { data: sess } = await supabase.auth.getSession()
  const token = sess.session?.access_token
  if (!token) throw new Error('Your session has expired. Sign in again to continue.')
  if (!base || !anon) {
    const { error } = await supabase.storage.from(LAPTOP_BUCKET).upload(path, file, { contentType: file.type, upsert: false, cacheControl: '31536000' })
    if (error) throw new Error(error.message || 'Upload failed.')
    onProgress(100)
    return
  }
  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', `${base.replace(/\/$/, '')}/storage/v1/object/${LAPTOP_BUCKET}/${path.split('/').map(encodeURIComponent).join('/')}`)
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
      reject(new Error(xhr.status === 401 || xhr.status === 403 ? 'You are not authorised to upload laptop posters.' : msg || `Upload failed (HTTP ${xhr.status}).`))
    }
    xhr.onerror = () => reject(new Error('Network error while uploading. Check your connection and try again.'))
    xhr.onabort = () => reject(new Error('Upload cancelled.'))
    xhr.send(file)
  })
}

const newPath = (file: File) => `${LAPTOP_FOLDER}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${EXT[file.type]}`
const removeFile = async (stored: string) => {
  const path = posterStoragePath(stored)
  if (!path) return
  try { await requireSupabase().storage.from(LAPTOP_BUCKET).remove([path]) } catch { /* best effort */ }
}

/** Add a poster (starts as a draft, appended to the end). The 8-poster cap is checked here and enforced again by a database trigger. */
export async function createLaptopPoster(input: { title: string; description: string; file: File; currentCount: number; nextOrder: number }, onProgress: (pct: number) => void): Promise<LaptopPoster> {
  if (input.currentCount >= MAX_LAPTOP_POSTERS) throw new Error(`You already have ${MAX_LAPTOP_POSTERS} posters. Delete one before adding another.`)
  const path = newPath(input.file)
  await uploadWithProgress(path, input.file, onProgress)
  const { data, error } = await requireSupabase().from(LAPTOP_TABLE)
    .insert({ title: input.title.trim(), description: input.description.trim(), image_url: path, active: true, publish_status: 'draft', display_order: input.nextOrder })
    .select(LAPTOP_COLUMNS).single()
  if (error || !data) { await removeFile(path); throw new Error(error?.message || `The image was uploaded but the poster could not be saved. ${NO_PERMISSION}`) }
  return withLaptopUrl(data as unknown as LaptopPosterRow)
}

type PosterPatch = Partial<{ title: string; description: string; image_path: string; is_published: boolean }>

/** Translates the admin's poster fields to the homepage_promotional_posters columns. */
function toColumns(patch: PosterPatch): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  if (patch.title !== undefined) out.title = patch.title
  if (patch.description !== undefined) out.description = patch.description
  if (patch.image_path !== undefined) out.image_url = patch.image_path
  if (patch.is_published !== undefined) {
    out.publish_status = patch.is_published ? 'published' : 'draft'
    if (patch.is_published) out.active = true
  }
  return out
}

async function updateRow(id: string, patch: PosterPatch): Promise<LaptopPoster> {
  const { data, error } = await requireSupabase().from(LAPTOP_TABLE).update(toColumns(patch)).eq('id', id).select(LAPTOP_COLUMNS)
  // RLS rejects non-admin updates silently (0 rows), so "no row returned" is treated as a permission failure.
  if (error || !data || data.length !== 1) throw new Error(error?.message || `The change could not be saved. ${NO_PERMISSION}`)
  return withLaptopUrl(data[0] as unknown as LaptopPosterRow)
}

export const updateLaptopPosterText = (id: string, v: { title: string; description: string }) => updateRow(id, { title: v.title.trim(), description: v.description.trim() })
export const setLaptopPosterPublished = (id: string, published: boolean) => updateRow(id, { is_published: published })

/** Replace the image only: upload to a fresh path, update the row, and delete the old file only after the row update succeeded. */
export async function replaceLaptopPosterImage(id: string, oldPath: string, file: File, onProgress: (pct: number) => void): Promise<LaptopPoster> {
  const path = newPath(file)
  await uploadWithProgress(path, file, onProgress)
  let saved: LaptopPoster
  try { saved = await updateRow(id, { image_path: path }) }
  catch (e) { await removeFile(path); throw new Error((e instanceof Error ? e.message : 'Could not save the new image.') + ' The existing image was kept.') }
  if (oldPath && oldPath !== path) await removeFile(oldPath)
  return saved
}

/** Delete the record first (it disappears from the public display), then remove the file (best effort). */
export async function deleteLaptopPoster(id: string, path: string): Promise<void> {
  const { data, error } = await requireSupabase().from(LAPTOP_TABLE).delete().eq('id', id).select('id')
  if (error || !data || data.length !== 1) throw new Error(error?.message || `The poster could not be deleted. ${NO_PERMISSION}`)
  await removeFile(path)
}

/** Persist a new order: ids[0] becomes display_order 1, and so on. */
export async function reorderLaptopPosters(ids: string[]): Promise<void> {
  const supabase = requireSupabase()
  const results = await Promise.all(ids.map((id, i) => supabase.from(LAPTOP_TABLE).update({ display_order: i + 1 }).eq('id', id).select('id')))
  const bad = results.find((r) => r.error || !r.data || r.data.length !== 1)
  if (bad) throw new Error(bad.error?.message || `The new order could not be saved. ${NO_PERMISSION}`)
}
