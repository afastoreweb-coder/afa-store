import { requireSupabase } from '../../lib/supabase'
import { resolveImageUrl } from '../../lib/productImages'
import type { AdminPhone, NewPhoneErrors, NewPhoneInput, PhoneAvailability, PhoneImage, PhonePatch, PhoneStatus } from '../types/preOwned'
import { PHONE_CONDITIONS } from '../types/preOwned'
import { deleteContent, releaseMedia } from './contentDeletion'
import type { DeletionResult } from './contentDeletion'

/**
 * Data access for the admin Pre-Owned Phones page. It uses the project's Supabase client and the `pre_owned_products`
 * table (snake_case columns from src/types/preOwned.ts). See supabase/migrations/202611130002_pre_owned_admin.sql.
 * Brand-new products are a different table and are never touched here.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>
const TABLE = 'pre_owned_products'
const IMAGE_BUCKET = import.meta.env.VITE_SUPABASE_RENDER_BUCKET || 'product-images'
const VIDEO_BUCKET = 'pre-owned-videos'
const PAGE = 1000

const str = (v: unknown): string => (v == null ? '' : String(v))
const numOrNull = (v: unknown): number | null => (v == null || v === '' || Number.isNaN(Number(v)) ? null : Number(v))
const randomId = () => Math.random().toString(36).slice(2, 7)

/** Convert the database storage path into a public playback URL for the admin UI. */
function videoPublicUrl(path: unknown): string | null {
  if (typeof path !== 'string' || !path.trim()) return null
  if (/^https?:\/\//i.test(path)) return path
  return requireSupabase().storage.from(VIDEO_BUCKET).getPublicUrl(path).data.publicUrl
}

function fail(error: { message: string } | null, fallback: string): never {
  throw new Error(error?.message || fallback)
}

function toPhone(row: Row, imei: string | null): AdminPhone {
  const availability: PhoneAvailability = row.availability === 'sold' || row.availability === 'reserved' ? row.availability : 'in_stock'
  const status: PhoneStatus = row.status === 'published' || row.status === 'draft' || row.status === 'archived'
    ? row.status : row.is_published === true ? 'published' : 'draft'
  // Same resolver and the same rules as the public pre-owned pages (lib/productImages).
  const images: PhoneImage[] = Array.isArray(row.images)
    ? row.images.flatMap((i: Row) => {
        const src = i && typeof i === 'object' ? resolveImageUrl(i.src) : resolveImageUrl(i)
        return src ? [{ src, alt: i && typeof i === 'object' ? str(i.alt) : '', label: i && typeof i === 'object' && i.label ? str(i.label) : undefined }] : []
      }).filter((img: PhoneImage, n: number, all: PhoneImage[]) => all.findIndex((x) => x.src === img.src) === n)
    : []
  return {
    id: str(row.id), slug: str(row.slug), name: str(row.name), storage: str(row.storage), color: str(row.color),
    imei,
    price_lkr: Number(row.price_lkr) || 0,
    previous_price_lkr: numOrNull(row.previous_price_lkr),
    battery_health: numOrNull(row.battery_health),
    physical_condition: str(row.physical_condition),
    warranty: row.warranty ? str(row.warranty) : null,
    sim: row.sim ? str(row.sim) : null,
    description: row.description ? str(row.description) : null,
    release_year: numOrNull(row.release_year),
    availability, status,
    stock_quantity: numOrNull(row.stock_quantity),
    images, video_url: videoPublicUrl(row.video_path), video_path: row.video_path ? str(row.video_path) : null, created_at: row.created_at ? str(row.created_at) : null,
  }
}

async function fetchAll(table: string, orderBy: string, ascending: boolean): Promise<Row[]> {
  const supabase = requireSupabase()
  const out: Row[] = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase.from(table).select('*').order(orderBy, { ascending }).range(from, from + PAGE - 1)
    if (error) fail(error, `Could not read ${table}.`)
    const rows = (data ?? []) as Row[]
    out.push(...rows)
    if (rows.length < PAGE) break
  }
  return out
}

/** Every pre-owned phone (drafts, sold and archived included). Throws when the database is not connected. */
export async function getPhones(): Promise<AdminPhone[]> {
  const [rows, details] = await Promise.all([fetchAll(TABLE, 'created_at', false), fetchAll('pre_owned_private_details', 'phone_id', true)])
  const imeis = new Map<string, string>(details.filter((d) => d.imei).map((d) => [str(d.phone_id), str(d.imei)]))
  return rows.map((r) => toPhone(r, imeis.get(str(r.id)) ?? null))
}

async function patch(id: string, values: Row, message: string) {
  const { error } = await requireSupabase().from(TABLE).update(values).eq('id', id)
  if (error) fail(error, message)
}

/** Battery, condition, price, stock and basic details. */
export async function updatePhone(id: string, values: PhonePatch): Promise<void> {
  const { imei, ...rest } = values
  if (Object.keys(rest).length) await patch(id, rest, 'Could not update the phone.')
  if (imei !== undefined) {
    const { error } = await requireSupabase().from('pre_owned_private_details').upsert({ phone_id: id, imei: imei || null }, { onConflict: 'phone_id' })
    if (error) fail(error, 'Could not save the IMEI.')
  }
}

export async function setStatus(id: string, status: PhoneStatus): Promise<void> {
  await patch(id, { status, is_published: status === 'published' }, 'Could not update publication status.')
}

/** Keeps the record; only flips availability and zeroes the stock. */
export async function markSold(id: string): Promise<void> {
  await patch(id, { availability: 'sold', stock_quantity: 0 }, 'Could not mark the phone as sold.')
}

export async function markInStock(p: AdminPhone): Promise<void> {
  await patch(p.id, { availability: 'in_stock', stock_quantity: Math.max(1, p.stock_quantity ?? 0) }, 'Could not mark the phone as in stock.')
}

/* ------------------------------------------------------------------ product video (pre-owned only) */

export const MAX_VIDEO_BYTES = 50 * 1024 * 1024
export const VIDEO_ACCEPT = 'video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov'

/** Returns a readable problem with a chosen video file, or null when it is fine. */
export function videoProblem(f: File): string | null {
  const okType = ['video/mp4', 'video/webm', 'video/quicktime'].includes(f.type) || (f.type === '' && /\.(mp4|webm|mov)$/i.test(f.name))
  if (!okType) return `${f.name} is not an MP4, WebM or MOV video.`
  if (f.size > MAX_VIDEO_BYTES) return `${f.name} is larger than 50 MB. Compress it or upload a shorter clip.`
  return null
}

/** Uploads one video under the phone's own folder (pre-owned/<id>/), so a URL always belongs to its product. */
async function uploadVideo(file: File, productId: string): Promise<{ path: string; url: string }> {
  const supabase = requireSupabase()
  const ext = (file.name.split('.').pop() || 'mp4').toLowerCase().replace(/[^a-z0-9]/g, '') || 'mp4'
  const path = `pre-owned/${productId}/video-${Date.now()}-${randomId()}.${ext}`
  const { error } = await supabase.storage.from(VIDEO_BUCKET).upload(path, file, { contentType: file.type || undefined })
  if (error) fail(error, `Could not upload ${file.name}.`)
  return { path, url: supabase.storage.from(VIDEO_BUCKET).getPublicUrl(path).data.publicUrl }
}

/** The database stores a bucket-relative path, never a user-supplied URL. */
function videoPathOf(path: string | null): string | null {
  return path && !/^https?:\/\//i.test(path) ? path : null
}

export type VideoChange = { kind: 'keep' } | { kind: 'remove' } | { kind: 'set'; file: File }

/**
 * Adds, replaces or removes the product video. 'keep' touches nothing. The row is only updated after a successful upload
 * (a failed row update removes the new file), and the previous file is deleted only after the row points at the new one.
 */
export async function saveVideo(p: AdminPhone, change: VideoChange): Promise<void> {
  if (change.kind === 'keep') return
  let uploaded: { path: string; url: string } | null = null
  if (change.kind === 'set') {
    const problem = videoProblem(change.file)
    if (problem) throw new Error(problem)
    uploaded = await uploadVideo(change.file, p.id)
  }
  const { error } = await requireSupabase().from(TABLE).update({ video_path: uploaded?.path ?? null }).eq('id', p.id)
  if (error) {
    if (uploaded) await removeUploads([uploaded.path], VIDEO_BUCKET).catch(() => undefined)
    const missing = /video_path/i.test(error.message)
    throw new Error(missing ? 'The video column is missing. Run the pre-owned video migration in Supabase first.' : error.message || 'Could not save the video.')
  }
  const old = videoPathOf(p.video_path ?? null)
  if (old && old !== uploaded?.path) await releaseMedia([{ value: old, bucket: VIDEO_BUCKET }])
}

export interface ImageDraft { key: string; src: string; file?: File; label?: string }

/** Uploads new files, keeps existing URLs, and saves the ordered list. The first image is the main one. */
export async function saveImages(p: AdminPhone, drafts: ImageDraft[]): Promise<void> {
  const supabase = requireSupabase()
  const images: PhoneImage[] = []
  for (let i = 0; i < drafts.length; i++) {
    const d = drafts[i]
    let src = d.src
    if (d.file) {
      const ext = (d.file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg'
      const path = `pre-owned/${p.slug || p.id}/${Date.now()}-${i}-${randomId()}.${ext}`
      const { error } = await supabase.storage.from(IMAGE_BUCKET).upload(path, d.file, { contentType: d.file.type || undefined })
      if (error) fail(error, `Could not upload ${d.file.name}.`)
      src = supabase.storage.from(IMAGE_BUCKET).getPublicUrl(path).data.publicUrl
    }
    images.push({ src, alt: `${p.name} ${p.storage}`.trim(), label: d.label })
  }
  try { await patch(p.id, { images }, 'Could not save images.') }
  catch (e) {
    await releaseMedia(drafts.flatMap((d, n) => (d.file ? [{ value: images[n].src }] : [])))
    throw e
  }
  // Remove the files of images the admin took out (the server keeps any file another record still uses).
  await releaseMedia(p.images.filter((o) => !images.some((n) => n.src === o.src)).map((o) => ({ value: o.src })))
}

/** Permanent delete through the secure Edge Function: the phone, its private details, its images and its video (unless shared). */
export async function deletePhone(id: string): Promise<DeletionResult> {
  return deleteContent('pre_owned', id)
}

/* ------------------------------------------------------------------ create */

const slugify = (v: string): string => v.toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
const newId = (): string =>
  typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${Date.now().toString(16)}-${randomId()}${randomId()}${randomId()}`

export const MAX_IMAGE_BYTES = 8 * 1024 * 1024

/** Checks the Add Phone form. Returns one message per invalid field; an empty object means it can be saved. */
export function validateNewPhone(i: NewPhoneInput): NewPhoneErrors {
  const e: NewPhoneErrors = {}
  if (!i.name.trim()) e.name = 'Enter the iPhone model.'
  if (!i.storage.trim()) e.storage = 'Enter the storage capacity, e.g. 256 GB.'
  if (!i.color.trim()) e.color = 'Enter the colour.'
  const price = Number(i.price_lkr)
  if (i.price_lkr.trim() === '' || Number.isNaN(price) || price < 0) e.price_lkr = 'Enter a valid selling price in LKR.'
  if (i.previous_price_lkr.trim() !== '' && (Number.isNaN(Number(i.previous_price_lkr)) || Number(i.previous_price_lkr) < 0)) e.previous_price_lkr = 'Previous price must be a positive number.'
  if (i.battery_health.trim() !== '' && (!/^\d+$/.test(i.battery_health.trim()) || Number(i.battery_health) > 100)) e.battery_health = 'Battery health must be a whole number from 0 to 100.'
  if (!PHONE_CONDITIONS.some((c) => c === i.physical_condition)) e.physical_condition = 'Choose the physical condition.'
  if (i.release_year.trim() !== '' && (!/^\d{4}$/.test(i.release_year.trim()) || Number(i.release_year) < 2007 || Number(i.release_year) > new Date().getFullYear() + 1)) e.release_year = 'Enter a valid 4-digit year.'
  if (i.imei.trim() !== '' && !/^\d{15}$/.test(i.imei.trim())) e.imei = 'An IMEI has exactly 15 digits.'
  if (!/^\d+$/.test(i.stock_quantity.trim())) e.stock_quantity = 'Stock must be a whole number, 0 or more.'
  else if (i.availability !== 'sold' && Number(i.stock_quantity) < 1) e.stock_quantity = 'In Stock and Reserved phones need a stock of at least 1.'
  const videoIssue = i.video?.file ? videoProblem(i.video.file) : null
  if (videoIssue) e.video = videoIssue
  const bad = i.images.find((d) => d.file && (!d.file.type.startsWith('image/') || d.file.size > MAX_IMAGE_BYTES))
  if (bad) e.images = `${bad.file?.name} is not an image under 8 MB.`
  else if (i.status === 'published' && i.images.length === 0) e.images = 'Add at least one image before publishing.'
  return e
}

/**
 * Saves the full Add / Edit form onto the EXISTING row (no new record, slug unchanged). Only the fields the form owns are written;
 * the old inspection columns (device_checks, condition_report, specifications, box_contents) are left exactly as they are.
 * Order: validate, IMEI duplicate check (ignoring this phone), video, images, then the row and the private IMEI.
 */
export async function updatePhoneFull(phone: AdminPhone, input: NewPhoneInput, video: VideoChange): Promise<void> {
  const errors = validateNewPhone(input)
  const first = Object.values(errors)[0]
  if (first) throw new Error(first)
  const supabase = requireSupabase()
  const imei = input.imei.trim()
  if (imei) {
    const { data, error } = await supabase.from('pre_owned_private_details').select('phone_id').eq('imei', imei).neq('phone_id', phone.id).limit(1)
    if (error) fail(error, 'Could not check the IMEI.')
    if (data && data.length) throw new Error('Another phone with this IMEI is already in your inventory.')
  }
  // Video first: if it fails nothing else has been changed. Images are only written when they actually changed.
  await saveVideo(phone, video)
  const unchanged = input.images.length === phone.images.length && input.images.every((d, n) => !d.file && d.src === phone.images[n].src && d.label === phone.images[n].label)
  if (!unchanged) await saveImages(phone, input.images)
  const stock = input.availability === 'sold' ? 0 : Number(input.stock_quantity)
  await patch(phone.id, {
    name: input.name.trim(), storage: input.storage.trim(), color: input.color.trim(),
    price_lkr: Number(input.price_lkr),
    previous_price_lkr: input.previous_price_lkr.trim() === '' ? null : Number(input.previous_price_lkr),
    battery_health: input.battery_health.trim() === '' ? null : Number(input.battery_health),
    physical_condition: input.physical_condition,
    warranty: input.warranty.trim() || null,
    sim: input.sim.trim() || null,
    description: input.description.trim() || null,
    release_year: input.release_year.trim() === '' ? null : Number(input.release_year),
    availability: input.availability, stock_quantity: stock,
    status: input.status, is_published: input.status === 'published',
  }, 'Could not update the phone.')
  const { error } = await supabase.from('pre_owned_private_details').upsert({ phone_id: phone.id, imei: imei || null }, { onConflict: 'phone_id' })
  if (error) fail(error, 'Could not save the IMEI.')
}

/** Finds a slug that no phone uses yet: model-storage-colour, then -2, -3 … */
async function uniqueSlug(i: NewPhoneInput, forceSuffix = false): Promise<string> {
  const base = slugify([i.name, i.storage, i.color].join(' ')) || 'pre-owned-iphone'
  const { data, error } = await requireSupabase().from(TABLE).select('slug').like('slug', `${base}%`)
  if (error) fail(error, 'Could not check for an existing product link.')
  const taken = new Set((data ?? []).map((r: Row) => str(r.slug)))
  if (!forceSuffix && !taken.has(base)) return base
  for (let n = 2; n < 500; n++) if (!taken.has(`${base}-${n}`)) return forceSuffix ? `${base}-${randomId()}` : `${base}-${n}`
  return `${base}-${randomId()}`
}

async function removeUploads(paths: string[], bucket = IMAGE_BUCKET): Promise<void> {
  if (!paths.length) return
  const { error } = await requireSupabase().storage.from(bucket).remove(paths)
  if (error) throw new Error(error.message)
}

/**
 * Adds a pre-owned phone: validate, make a unique slug, upload the images, insert the product row, then insert the IMEI.
 * If any step fails, everything done before it is undone (uploaded files removed, product row deleted), so no orphaned
 * images or half-saved phones are left behind. The id is a TEXT uuid, matching pre_owned_products.id.
 */
export async function createPhone(input: NewPhoneInput): Promise<{ id: string; slug: string }> {
  const errors = validateNewPhone(input)
  const first = Object.values(errors)[0]
  if (first) throw new Error(first)

  const supabase = requireSupabase()
  const imei = input.imei.trim()
  if (imei) {
    const { data, error } = await supabase.from('pre_owned_private_details').select('phone_id').eq('imei', imei).limit(1)
    if (error) fail(error, 'Could not check the IMEI.')
    if (data && data.length) throw new Error('A phone with this IMEI is already in your inventory.')
  }

  const id = newId()
  const name = input.name.trim()
  const storage = input.storage.trim()
  const alt = `${name} ${storage}`.trim()

  // 1. Upload every new image. If any upload fails, remove the ones that already went up.
  const uploadedImages: string[] = []
  const uploadedVideos: string[] = []
  const results = await Promise.allSettled(input.images.map(async (d, n) => {
    if (!d.file) return d.src
    const ext = (d.file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg'
    const path = `pre-owned/${id}/${Date.now()}-${n}-${randomId()}.${ext}`
    const { error } = await supabase.storage.from(IMAGE_BUCKET).upload(path, d.file, { contentType: d.file.type || undefined })
    if (error) throw new Error(`Could not upload ${d.file.name}: ${error.message}`)
    uploadedImages.push(path)
    return supabase.storage.from(IMAGE_BUCKET).getPublicUrl(path).data.publicUrl
  }))
  const failed = results.find((r): r is PromiseRejectedResult => r.status === 'rejected')
  if (failed) {
    await Promise.all([removeUploads(uploadedImages), removeUploads(uploadedVideos, VIDEO_BUCKET)]).catch(() => undefined)
    throw new Error(failed.reason instanceof Error ? failed.reason.message : 'Could not upload the images.')
  }
  // 1b. Optional video, stored in the dedicated pre-owned-videos bucket.
  let videoUrl: string | null = null
  if (input.video?.file) {
    try {
      const up = await uploadVideo(input.video.file, id)
      uploadedVideos.push(up.path)
      videoUrl = up.path
    } catch (e) {
      await Promise.all([removeUploads(uploadedImages), removeUploads(uploadedVideos, VIDEO_BUCKET)]).catch(() => undefined)
      throw e
    }
  }
  const images: PhoneImage[] = results.map((r, n) => ({
    src: (r as PromiseFulfilledResult<string>).value, alt, label: input.images[n].label,
  }))

  const undo = async (): Promise<string> => {
    const notes: string[] = []
    try { await Promise.all([removeUploads(uploadedImages), removeUploads(uploadedVideos, VIDEO_BUCKET)]) } catch { notes.push('some uploaded files could not be removed') }
    try {
      const { error } = await supabase.from(TABLE).delete().eq('id', id)
      if (error) throw error
    } catch { notes.push('the partial record could not be removed') }
    return notes.length ? ` (Cleanup issue: ${notes.join('; ')}.)` : ''
  }

  // 2. Insert the product row (retrying with a fresh slug if another phone took it meanwhile).
  const stock = input.availability === 'sold' ? 0 : Number(input.stock_quantity)
  let slug = ''
  let inserted = false
  for (let attempt = 0; attempt < 3 && !inserted; attempt++) {
    slug = await uniqueSlug(input, attempt > 0).catch(async (e: Error) => { await Promise.all([removeUploads(uploadedImages), removeUploads(uploadedVideos, VIDEO_BUCKET)]).catch(() => undefined); throw e })
    const { error } = await supabase.from(TABLE).insert({
      id, slug, name, storage, color: input.color.trim(),
      price_lkr: Number(input.price_lkr),
      previous_price_lkr: input.previous_price_lkr.trim() === '' ? null : Number(input.previous_price_lkr),
      battery_health: input.battery_health.trim() === '' ? null : Number(input.battery_health),
      physical_condition: input.physical_condition,
      warranty: input.warranty.trim() || null,
      sim: input.sim.trim() || null,
      description: input.description.trim() || null,
      images,
      ...(videoUrl ? { video_path: videoUrl } : {}),
      availability: input.availability,
      release_year: input.release_year.trim() === '' ? null : Number(input.release_year),
      stock_quantity: stock,
      status: input.status,
      is_published: input.status === 'published',
    })
    if (!error) { inserted = true; break }
    const slugClash = error.code === '23505' && /slug/i.test(error.message + (error.details ?? ''))
    if (!slugClash || attempt === 2) {
      const note = await undo()
      throw new Error(`${error.message || 'Could not save the phone.'}${note}`)
    }
  }

  // 3. Insert the private IMEI. If that fails, remove the phone and its images so nothing is half-saved.
  if (imei) {
    const { error } = await supabase.from('pre_owned_private_details').insert({ phone_id: id, imei })
    if (error) {
      const note = await undo()
      throw new Error(`The phone was not saved because the IMEI could not be stored: ${error.message}${note}`)
    }
  }
  return { id, slug }
}
