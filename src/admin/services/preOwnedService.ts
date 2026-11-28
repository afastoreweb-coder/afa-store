import { requireSupabase } from '../../lib/supabase'
import type { AdminPhone, PhoneAvailability, PhoneImage, PhonePatch, PhoneStatus } from '../types/preOwned'

/**
 * Data access for the admin Pre-Owned Phones page. It uses the project's Supabase client and the `pre_owned_products`
 * table (snake_case columns from src/types/preOwned.ts). See supabase/migrations/202611130002_pre_owned_admin.sql.
 * Brand-new products are a different table and are never touched here.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>
const TABLE = 'pre_owned_products'
const BUCKET = import.meta.env.VITE_SUPABASE_RENDER_BUCKET || 'product-images'
const PAGE = 1000

const str = (v: unknown): string => (v == null ? '' : String(v))
const numOrNull = (v: unknown): number | null => (v == null || v === '' || Number.isNaN(Number(v)) ? null : Number(v))
const randomId = () => Math.random().toString(36).slice(2, 7)

function fail(error: { message: string } | null, fallback: string): never {
  throw new Error(error?.message || fallback)
}

/** Image values may be full URLs, site paths or storage paths. */
function imageSrc(value: string): string {
  if (/^https?:\/\//i.test(value) || value.startsWith('/')) return value
  return requireSupabase().storage.from(BUCKET).getPublicUrl(value.replace(/^product-images\//, '')).data.publicUrl
}

function toPhone(row: Row, imei: string | null): AdminPhone {
  const availability: PhoneAvailability = row.availability === 'sold' || row.availability === 'reserved' ? row.availability : 'in_stock'
  const status: PhoneStatus = row.status === 'published' || row.status === 'draft' || row.status === 'archived'
    ? row.status : row.is_published === true ? 'published' : 'draft'
  const images: PhoneImage[] = Array.isArray(row.images)
    ? row.images.filter((i: Row) => i && typeof i.src === 'string' && i.src).map((i: Row) => ({ src: imageSrc(i.src), alt: str(i.alt), label: i.label ? str(i.label) : undefined }))
    : []
  return {
    id: str(row.id), slug: str(row.slug), name: str(row.name), storage: str(row.storage), color: str(row.color),
    imei,
    price_lkr: Number(row.price_lkr) || 0,
    previous_price_lkr: numOrNull(row.previous_price_lkr),
    battery_health: numOrNull(row.battery_health),
    physical_condition: str(row.physical_condition),
    availability, status,
    stock_quantity: numOrNull(row.stock_quantity),
    images, created_at: row.created_at ? str(row.created_at) : null,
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
      const { error } = await supabase.storage.from(BUCKET).upload(path, d.file, { contentType: d.file.type || undefined })
      if (error) fail(error, `Could not upload ${d.file.name}.`)
      src = supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl
    }
    images.push({ src, alt: `${p.name} ${p.storage}`.trim(), label: d.label })
  }
  await patch(p.id, { images }, 'Could not save images.')
}

export async function deletePhone(id: string): Promise<void> {
  const { error } = await requireSupabase().from(TABLE).delete().eq('id', id)
  if (error) fail(error, 'Could not delete the phone.')
}
