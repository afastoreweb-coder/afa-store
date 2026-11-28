import { requireSupabase } from '../../lib/supabase'
import { CATEGORY_DB, PRODUCT_CATEGORIES } from '../types/products'
import type { ProductCategory } from '../types/products'
import { DEFAULT_LOW_STOCK_THRESHOLD } from '../types/stock'
import type {
  AdjustInput, AdjustmentType, AlertCondition, HistoryFilters, InventoryItem, StockAdjustmentRecord, StockAlert, StockItemType,
} from '../types/stock'

/**
 * Data access for Stock Management. Inventory is read from the EXISTING tables (products + product_variants for brand-new
 * stock, pre_owned_products for pre-owned phones); no third copy is kept. Writes go through the `adjust_stock` database
 * function so the quantity update and its history row succeed or fail together.
 * See supabase/migrations/202611160001_stock_management.sql.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>
const BUCKET = import.meta.env.VITE_SUPABASE_RENDER_BUCKET || 'product-images'
const PAGE = 1000

const str = (v: unknown): string => (v == null ? '' : String(v))
const numOrNull = (v: unknown): number | null => (v == null || v === '' || Number.isNaN(Number(v)) ? null : Number(v))

function fail(error: { message: string; code?: string } | null, fallback: string): never {
  const missing = error?.code === '42P01' || error?.code === 'PGRST205' || /does not exist|schema cache/i.test(error?.message ?? '')
  throw new Error(missing ? `${error?.message ?? fallback} — run the stock management migration (202611160001_stock_management.sql).` : error?.message || fallback)
}

function imageSrc(value: string): string {
  if (/^https?:\/\//i.test(value) || value.startsWith('/')) return value
  return requireSupabase().storage.from(BUCKET).getPublicUrl(value.replace(/^product-images\//, '')).data.publicUrl
}

async function fetchAll(table: string, orderBy: string, filter?: [string, string]): Promise<Row[]> {
  const supabase = requireSupabase()
  const out: Row[] = []
  for (let from = 0; ; from += PAGE) {
    let q = supabase.from(table).select('*')
    if (filter) q = q.eq(filter[0], filter[1])
    const { data, error } = await q.order(orderBy, { ascending: true }).range(from, from + PAGE - 1)
    if (error) fail(error, `Could not read ${table}.`)
    const rows = (data ?? []) as Row[]
    out.push(...rows)
    if (rows.length < PAGE) break
  }
  return out
}

const categoryFromDb = (value: unknown): ProductCategory =>
  PRODUCT_CATEGORIES.find((c) => CATEGORY_DB[c] === String(value).toLowerCase()) ?? 'Accessories'
const categoryLabel = (value: unknown): string => categoryFromDb(value)

/* ───────────── inventory ───────────── */

/** Every brand-new variant and every in-stock pre-owned phone (archived products and sold phones are not stock). */
export async function getInventory(): Promise<InventoryItem[]> {
  const [products, variants, colours, phones] = await Promise.all([
    fetchAll('products', 'created_at', ['listing_type', 'new']),
    fetchAll('product_variants', 'id'),
    fetchAll('product_colors', 'id'),
    fetchAll('pre_owned_products', 'created_at'),
  ])
  const productById = new Map<string, Row>(products.map((p) => [str(p.id), p]))
  const colourName = new Map<string, string>(colours.map((c) => [str(c.id), str(c.color_name)]))
  const items: InventoryItem[] = []

  for (const v of variants) {
    const p = productById.get(str(v.product_id))
    if (!p || p.status === 'archived' || v.is_available === false) continue
    const colour = str(v.colour_name) || (v.color_id ? colourName.get(str(v.color_id)) ?? '' : '')
    const imgs: string[] = Array.isArray(p.images) ? p.images.filter((u: unknown) => typeof u === 'string') : []
    const image = str(p.main_image_url) || imgs[0] || ''
    items.push({
      key: `new:${str(v.id)}`, type: 'new', id: str(v.id), name: str(p.name),
      config: [str(v.variant_label), colour].filter(Boolean).join(' • '),
      category: categoryFromDb(p.category), sku: str(v.sku), modelNumber: str(p.model_number),
      quantity: Math.max(0, Number(v.stock_quantity) || 0),
      threshold: numOrNull(v.low_stock_threshold) ?? DEFAULT_LOW_STOCK_THRESHOLD,
      image: image ? imageSrc(image) : null,
    })
  }

  for (const ph of phones) {
    if (ph.status === 'archived' || ph.availability === 'sold') continue
    const first = Array.isArray(ph.images) ? ph.images.find((i: Row) => i && typeof i.src === 'string' && i.src) : undefined
    items.push({
      key: `pre_owned:${str(ph.id)}`, type: 'pre_owned', id: str(ph.id), name: str(ph.name),
      config: [str(ph.storage), str(ph.color)].filter(Boolean).join(' • '),
      category: 'iPhone', sku: '', modelNumber: '',
      quantity: Math.max(0, Number(ph.stock_quantity) || 0),
      threshold: numOrNull(ph.low_stock_threshold) ?? DEFAULT_LOW_STOCK_THRESHOLD,
      image: first ? imageSrc(first.src) : null,
    })
  }
  return items
}

/** Changes the low-stock threshold of one item. The alert trigger re-evaluates it automatically. */
export async function setThreshold(item: InventoryItem, threshold: number): Promise<void> {
  const table = item.type === 'new' ? 'product_variants' : 'pre_owned_products'
  const { error } = await requireSupabase().from(table).update({ low_stock_threshold: Math.max(0, Math.floor(threshold)) }).eq('id', item.id)
  if (error) fail(error, 'Could not save the threshold.')
}

/* ───────────── adjustments ───────────── */

export interface AdjustResult { historyId: string; previous: number; change: number; next: number }

/** One atomic database call: validates, updates the stock, writes the history row. */
export async function adjustStock(input: AdjustInput): Promise<AdjustResult> {
  const { data, error } = await requireSupabase().rpc('adjust_stock', {
    p_item_type: input.type, p_item_id: input.id, p_adjustment_type: input.adjustment, p_quantity: input.quantity,
    p_reason: input.reason, p_reference: input.reference.trim() || null, p_notes: input.notes.trim() || null,
  })
  if (error) fail(error, 'Could not update the stock.')
  const r = (data ?? {}) as Row
  return { historyId: str(r.history_id), previous: Number(r.previous_quantity), change: Number(r.quantity_change), next: Number(r.new_quantity) }
}

/* ───────────── alerts ───────────── */

const toAlert = (r: Row): StockAlert => ({
  id: str(r.id), type: r.item_type === 'pre_owned' ? 'pre_owned' : 'new', itemId: str(r.item_id),
  condition: (r.condition === 'out_of_stock' ? 'out_of_stock' : 'low_stock') as AlertCondition,
  status: r.status === 'resolved' ? 'resolved' : 'active',
  name: str(r.item_name), label: str(r.item_label), category: categoryLabel(r.category),
  quantity: Number(r.quantity) || 0, threshold: Number(r.threshold) || 0,
  openedAt: str(r.opened_at), resolvedAt: r.resolved_at ? str(r.resolved_at) : null, updatedAt: str(r.updated_at), image: null,
})

/** Photos are not stored on the alert; look them up from the real product rows. */
async function attachImages(alerts: StockAlert[]): Promise<StockAlert[]> {
  if (!alerts.length) return alerts
  const supabase = requireSupabase()
  const variantIds = alerts.filter((a) => a.type === 'new').map((a) => a.itemId)
  const phoneIds = alerts.filter((a) => a.type === 'pre_owned').map((a) => a.itemId)
  const images = new Map<string, string>()

  if (variantIds.length) {
    const { data: vs } = await supabase.from('product_variants').select('id, product_id').in('id', variantIds)
    const productIds = [...new Set((vs ?? []).map((v: Row) => str(v.product_id)))]
    const { data: ps } = productIds.length ? await supabase.from('products').select('id, main_image_url, images').in('id', productIds) : { data: [] as Row[] }
    const byProduct = new Map<string, string>((ps ?? []).map((p: Row) => {
      const imgs: string[] = Array.isArray(p.images) ? p.images.filter((u: unknown) => typeof u === 'string') : []
      return [str(p.id), str(p.main_image_url) || imgs[0] || '']
    }))
    for (const v of vs ?? []) { const src = byProduct.get(str((v as Row).product_id)); if (src) images.set(`new:${str((v as Row).id)}`, imageSrc(src)) }
  }
  if (phoneIds.length) {
    const { data: phs } = await supabase.from('pre_owned_products').select('id, images').in('id', phoneIds)
    for (const ph of (phs ?? []) as Row[]) {
      const first = Array.isArray(ph.images) ? ph.images.find((i: Row) => i && typeof i.src === 'string' && i.src) : undefined
      if (first) images.set(`pre_owned:${str(ph.id)}`, imageSrc(first.src))
    }
  }
  return alerts.map((a) => ({ ...a, image: images.get(`${a.type}:${a.itemId}`) ?? null }))
}

/** Active alerts first (out of stock, then lowest quantity), or resolved ones when asked. */
export async function getAlerts(status: 'active' | 'resolved' = 'active', limit = 500): Promise<StockAlert[]> {
  const { data, error } = await requireSupabase().from('stock_alerts').select('*').eq('status', status).order('updated_at', { ascending: false }).limit(limit)
  if (error) fail(error, 'Could not read stock alerts.')
  const rows = ((data ?? []) as Row[]).map(toAlert)
  if (status === 'active') rows.sort((a, b) => Number(b.condition === 'out_of_stock') - Number(a.condition === 'out_of_stock') || a.quantity - b.quantity)
  return attachImages(rows)
}

export interface AlertCounts { active: number; low: number; out: number }

/** Lightweight counts for the header bell. */
export async function getAlertCounts(): Promise<AlertCounts> {
  const supabase = requireSupabase()
  const count = async (condition: AlertCondition) => {
    const { count: n, error } = await supabase.from('stock_alerts').select('id', { count: 'exact', head: true }).eq('status', 'active').eq('condition', condition)
    if (error) fail(error, 'Could not read stock alerts.')
    return n ?? 0
  }
  const [low, out] = await Promise.all([count('low_stock'), count('out_of_stock')])
  return { active: low + out, low, out }
}

/* ───────────── history ───────────── */

const toRecord = (r: Row): StockAdjustmentRecord => ({
  id: str(r.id), type: r.item_type === 'pre_owned' ? 'pre_owned' : 'new', itemId: r.variant_id ? str(r.variant_id) : r.pre_owned_id ? str(r.pre_owned_id) : null,
  name: str(r.item_name), label: str(r.item_label), category: categoryLabel(r.category),
  adjustment: (['increase', 'decrease', 'set'].includes(r.adjustment_type) ? r.adjustment_type : 'set') as AdjustmentType,
  previous: Number(r.previous_quantity), change: Number(r.quantity_change), next: Number(r.new_quantity),
  reason: str(r.reason), reference: r.reference_number ? str(r.reference_number) : null, notes: r.notes ? str(r.notes) : null,
  by: r.performed_by_email ? str(r.performed_by_email) : null, at: str(r.created_at),
})

export async function getHistory(f: HistoryFilters, page: number, pageSize: number): Promise<{ rows: StockAdjustmentRecord[]; total: number }> {
  let q = requireSupabase().from('stock_adjustments').select('*', { count: 'exact' })
  const term = f.search.trim().replace(/[%,()]/g, ' ')
  if (term) q = q.ilike('item_name', `%${term}%`)
  if (f.type) q = q.eq('item_type', f.type)
  if (f.adjustment) q = q.eq('adjustment_type', f.adjustment)
  if (f.from) q = q.gte('created_at', new Date(`${f.from}T00:00:00`).toISOString())
  if (f.to) q = q.lt('created_at', new Date(new Date(`${f.to}T00:00:00`).getTime() + 86_400_000).toISOString())
  const { data, error, count } = await q.order('created_at', { ascending: false }).range((page - 1) * pageSize, page * pageSize - 1)
  if (error) fail(error, 'Could not read stock history.')
  return { rows: ((data ?? []) as Row[]).map(toRecord), total: count ?? 0 }
}

export async function getRecentActivity(limit = 4): Promise<StockAdjustmentRecord[]> {
  const { data, error } = await requireSupabase().from('stock_adjustments').select('*').order('created_at', { ascending: false }).limit(limit)
  if (error) fail(error, 'Could not read stock history.')
  return ((data ?? []) as Row[]).map(toRecord)
}

/** Net units added (+) or removed (−) over the last `days` days, summed from the real history. */
export async function getNetChange(days = 30): Promise<number> {
  const since = new Date(Date.now() - days * 86_400_000).toISOString()
  const supabase = requireSupabase()
  let net = 0
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase.from('stock_adjustments').select('quantity_change').gte('created_at', since).order('created_at').range(from, from + PAGE - 1)
    if (error) fail(error, 'Could not read stock history.')
    const rows = (data ?? []) as Row[]
    net += rows.reduce((n, r) => n + (Number(r.quantity_change) || 0), 0)
    if (rows.length < PAGE) break
  }
  return net
}

export const itemKey = (type: StockItemType, id: string) => `${type}:${id}`
