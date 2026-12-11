import { requireSupabase } from '../../lib/supabase'
import { productGallery } from '../../lib/productImages'
import { specificationLabel } from '../../lib/specLabels'
import { SPEC_FIELDS, legacyRefFor } from '../lib/specFields'
import type { SpecGroup } from '../lib/specFields'
import { CATEGORY_DB, EMPTY_PRIVATE, PRODUCT_CATEGORIES } from '../types/products'
import { deleteContent, releaseMedia } from './contentDeletion'
import type { DeletionResult } from './contentDeletion'
import type {
  HighlightItem, PrivateDetails, ProductCategory, ProductDraft, ProductStatus, ProductVariant, SpecItem, StoreProduct,
} from '../types/products'

/**
 * Data access for the admin Products page. It uses the project's existing Supabase client and the existing tables
 * (`products`, `product_variants`, `product_colors`, `product_specs`) plus one owner-only table,
 * `product_private_details`. See supabase/migrations/202611130001_admin_products_management.sql for the
 * additive columns and the Row Level Security policies that restrict writes to the store owner.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>

const BUCKET = import.meta.env.VITE_SUPABASE_RENDER_BUCKET || 'product-images'
const PAGE = 1000

const str = (v: unknown): string => (v == null ? '' : String(v))
const strOrNull = (v: unknown): string | null => (v == null || v === '' ? null : String(v))
const numOrNull = (v: unknown): number | null => (v == null || v === '' || Number.isNaN(Number(v)) ? null : Number(v))

function fail(error: { message: string } | null, fallback: string): never {
  throw new Error(error?.message || fallback)
}

/** Reads every row of a table, 1000 at a time (Supabase's default page cap). */
async function fetchAll(table: string, columns: string, orderBy: string, ascending = true, eq?: [string, string]): Promise<Row[]> {
  const supabase = requireSupabase()
  const out: Row[] = []
  for (let from = 0; ; from += PAGE) {
    let query = supabase.from(table).select(columns)
    if (eq) query = query.eq(eq[0], eq[1])
    const { data, error } = await query.order(orderBy, { ascending }).range(from, from + PAGE - 1)
    if (error) fail(error, `Could not read ${table}.`)
    const rows = (data ?? []) as unknown as Row[]
    out.push(...rows)
    if (rows.length < PAGE) break
  }
  return out
}

/* ---------- storage-size helpers ---------- */
export function formatStorage(gb: number): string {
  if (!gb) return ''
  return gb >= 1024 && gb % 1024 === 0 ? `${gb / 1024} TB` : `${gb} GB`
}
function parseStorageGb(label: string): number {
  const m = label.match(/(\d+(?:\.\d+)?)\s*(tb|gb)/i)
  if (!m) return 0
  return Math.round(Number(m[1]) * (m[2].toLowerCase() === 'tb' ? 1024 : 1))
}

function categoryFromDb(value: unknown): ProductCategory {
  const found = PRODUCT_CATEGORIES.find((c) => CATEGORY_DB[c] === String(value).toLowerCase())
  return found ?? 'Accessories'
}

function parseJsonList(raw: unknown): unknown[] | undefined {
  let data = raw
  if (typeof data === 'string') {
    try { data = JSON.parse(data) } catch { return undefined }
  }
  return Array.isArray(data) ? data : undefined
}

/**
 * The product's specification rows. The admin-managed list (`product_specs.spec_items`) is used when it exists; older products
 * start from whatever is already stored in the display / camera / performance JSON columns, so nothing is lost on first edit.
 */
function specsFromRow(row: Row | undefined): SpecItem[] {
  if (!row) return []
  const managed = parseJsonList(row.spec_items)
  if (managed && managed.length) {
    return managed.flatMap((item): SpecItem[] => {
      if (!item || typeof item !== 'object') return []
      const o = item as Row
      const label = str(o.label).trim()
      if (!label) return []
      const ref = o.ref && typeof o.ref === 'object' && ['display', 'camera', 'performance'].includes(str(o.ref.group)) && str(o.ref.key)
        ? { group: o.ref.group as SpecGroup, key: str(o.ref.key) } : undefined
      return [{ label, value: str(o.value), visible: o.visible !== false, ref }]
    })
  }
  const out: SpecItem[] = []
  for (const group of ['display', 'camera', 'performance'] as const) {
    const values = row[group]
    if (!values || typeof values !== 'object' || Array.isArray(values)) continue
    for (const [key, raw] of Object.entries(values as Row)) {
      if (raw == null || raw === '') continue
      const value = Array.isArray(raw) ? raw.join(', ') : String(raw).trim()
      if (value) out.push({ label: specificationLabel(key), value, visible: true, ref: { group, key } })
    }
  }
  return out
}

function highlightsFromRow(row: Row | undefined): HighlightItem[] {
  const list = parseJsonList(row?.highlights)
  if (!list) return []
  return list.flatMap((item): HighlightItem[] => {
    if (typeof item === 'string') return item.trim() ? [{ title: item.trim(), text: '', icon: '', visible: true }] : []
    if (!item || typeof item !== 'object') return []
    const o = item as Row
    const title = str(o.title ?? o.label ?? o.name).trim()
    if (!title) return []
    return [{ title, text: str(o.text ?? o.description).trim(), icon: str(o.icon), visible: o.visible !== false }]
  })
}

/* ---------- reads ---------- */

/** All brand-new products with their variants and specs. Throws when the database is not connected. */
export async function getProducts(): Promise<StoreProduct[]> {
  const [products, variants, colours, specs] = await Promise.all([
    fetchAll('products', '*', 'created_at', false, ['listing_type', 'new']),
    fetchAll('product_variants', '*', 'id'),
    fetchAll('product_colors', 'id, product_id, color_name', 'id'),
    fetchAll('product_specs', '*', 'product_id'),
  ])

  const colourName = new Map<string, string>(colours.map((c) => [str(c.id), str(c.color_name)]))
  const variantsByProduct = new Map<string, ProductVariant[]>()
  for (const v of variants) {
    if (v.is_available === false) continue
    const list = variantsByProduct.get(str(v.product_id)) ?? []
    list.push({
      id: str(v.id),
      label: str(v.variant_label) || formatStorage(Number(v.storage_gb) || 0),
      colour: str(v.colour_name) || (v.color_id ? colourName.get(str(v.color_id)) ?? '' : ''),
      selling_price_lkr: Number(v.price_lkr) || 0,
      stock_quantity: Number(v.stock_quantity) || 0,
      sku: str(v.sku),
    })
    variantsByProduct.set(str(v.product_id), list)
  }
  const specsByProduct = new Map<string, Row>(specs.map((s) => [str(s.product_id), s]))

  return products.map((row): StoreProduct => {
    const category = categoryFromDb(row.category)
    const status: ProductStatus =
      row.status === 'published' || row.status === 'draft' || row.status === 'archived'
        ? row.status
        : row.is_published ? 'published' : 'draft'
    // Same rule as the public site (lib/productImages): main_image_url first, then the gallery, resolved to public URLs.
    const images = productGallery(row)
    return {
      id: str(row.id),
      slug: str(row.slug),
      brand_name: str(row.brand_name),
      name: str(row.name),
      category,
      model_number: strOrNull(row.model_number),
      condition: 'brand_new',
      selling_price_lkr: Number(row.starting_price_lkr) || 0,
      original_price_lkr: numOrNull(row.original_price_lkr),
      short_description: strOrNull(row.short_description),
      full_description: strOrNull(row.description),
      status,
      is_visible: typeof row.is_visible === 'boolean' ? row.is_visible : Boolean(row.is_published),
      variants: variantsByProduct.get(str(row.id)) ?? [],
      images,
      main_image_url: images[0] ?? null,
      specs: specsFromRow(specsByProduct.get(str(row.id))),
      highlights: highlightsFromRow(specsByProduct.get(str(row.id))),
      created_at: strOrNull(row.created_at),
    }
  })
}

/** Owner-only fields for one product (blocked by RLS for everyone else). */
export async function getPrivateDetails(productId: string): Promise<PrivateDetails> {
  const { data, error } = await requireSupabase().from('product_private_details').select('*').eq('product_id', productId).maybeSingle()
  if (error) fail(error, 'Could not load private product details.')
  if (!data) return { ...EMPTY_PRIVATE }
  return {
    purchase_cost_lkr: str(data.purchase_cost_lkr),
    purchase_details: str(data.purchase_details),
    supplier_information: str(data.supplier_information),
    admin_description: str(data.admin_description),
    private_admin_notes: str(data.private_admin_notes),
  }
}

/* ---------- writes ---------- */

const slugify = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'product'
const randomId = () => Math.random().toString(36).slice(2, 7)

/** A product is public on the storefront only when it is Published AND set visible. */
const isLive = (status: ProductStatus, visible: boolean) => status === 'published' && visible

async function uploadImage(file: File, folder: string, index: number): Promise<string> {
  const supabase = requireSupabase()
  const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '')
  const path = `products/${folder}/${Date.now()}-${index}-${randomId()}.${ext || 'jpg'}`
  const { error } = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type || undefined, upsert: false })
  if (error) fail(error, `Could not upload ${file.name}.`)
  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl
}

function variantRows(draft: ProductDraft, productId: string) {
  const base = Number(draft.selling_price_lkr)
  return draft.variants.map((v) => ({
    id: v.id,
    row: {
      product_id: productId,
      variant_label: v.label.trim() || null,
      storage_gb: parseStorageGb(v.label),
      colour_name: v.colour.trim() || null,
      price_lkr: v.price.trim() === '' ? base : Number(v.price),
      stock_quantity: Math.max(0, Math.floor(Number(v.stock) || 0)),
      sku: v.sku.trim() || null,
      is_available: true,
    },
  }))
}

/** Limit of highlights the public page can show beside the product. */
export const MAX_HIGHLIGHTS = 4

async function saveSpecs(productId: string, draft: ProductDraft) {
  const supabase = requireSupabase()
  const items = draft.specs
    .map((s) => ({ label: s.label.trim(), value: s.value.trim(), visible: s.visible, ref: s.ref }))
    .filter((s) => s.label !== '' || s.value !== '')
    .filter((s) => s.label !== '')

  // Legacy JSON groups keep only what is public, so anything that still reads them never shows a hidden or empty spec.
  const groups: Record<SpecGroup, Row> = { display: {}, camera: {}, performance: {} }
  for (const item of items) {
    if (!item.visible || !item.value) continue
    const ref = item.ref ?? legacyRefFor(draft.category, item.label)
    if (!ref) continue
    const field = SPEC_FIELDS[draft.category].find((f) => f.group === ref.group && f.key === ref.key)
    groups[ref.group][ref.key] = field?.numeric && !Number.isNaN(Number(item.value)) ? Number(item.value) : item.value
  }
  const highlights = draft.highlights
    .map((h) => ({ title: h.title.trim(), text: h.text.trim(), icon: h.icon, visible: h.visible }))
    .filter((h) => h.title !== '')

  const payload = { display: groups.display, camera: groups.camera, performance: groups.performance, spec_items: items, highlights }
  const existing = await supabase.from('product_specs').select('product_id').eq('product_id', productId).maybeSingle()
  if (existing.error) fail(existing.error, 'Could not read specifications.')
  const result = existing.data
    ? await supabase.from('product_specs').update(payload).eq('product_id', productId)
    : await supabase.from('product_specs').insert({ product_id: productId, ...payload })
  if (result.error) {
    if (/spec_items|highlights/i.test(result.error.message)) {
      throw new Error('The database is missing the specification / highlight columns. Run the migration supabase/migrations/202612090001_product_specs_items_highlights.sql, then save again.')
    }
    fail(result.error, 'Could not save specifications.')
  }
}

async function savePrivate(productId: string, p: PrivateDetails) {
  const cost = p.purchase_cost_lkr.trim()
  const { error } = await requireSupabase().from('product_private_details').upsert(
    {
      product_id: productId,
      purchase_cost_lkr: cost === '' ? null : Number(cost),
      purchase_details: strOrNull(p.purchase_details.trim()),
      supplier_information: strOrNull(p.supplier_information.trim()),
      admin_description: strOrNull(p.admin_description.trim()),
      private_admin_notes: strOrNull(p.private_admin_notes.trim()),
    },
    { onConflict: 'product_id' },
  )
  if (error) fail(error, 'Could not save private product details.')
}

async function saveVariants(productId: string, draft: ProductDraft, keepExisting: boolean) {
  const supabase = requireSupabase()
  const rows = variantRows(draft, productId)
  if (keepExisting) {
    const { data, error } = await supabase.from('product_variants').select('id').eq('product_id', productId)
    if (error) fail(error, 'Could not read variants.')
    const keep = new Set(rows.filter((r) => r.id).map((r) => r.id))
    const removed = (data ?? []).map((r: Row) => str(r.id)).filter((id) => !keep.has(id))
    if (removed.length) {
      const del = await supabase.from('product_variants').delete().in('id', removed)
      if (del.error) fail(del.error, 'Could not remove variants.')
    }
  }
  for (const r of rows) {
    const result = r.id
      ? await supabase.from('product_variants').update(r.row).eq('id', r.id)
      : await supabase.from('product_variants').insert(r.row)
    if (result.error) fail(result.error, 'Could not save variants.')
  }
}

/** Uploads new files and keeps existing URLs. `uploaded` lists only the files uploaded by THIS call, so a failed save can remove them again. */
async function resolveImages(draft: ProductDraft, folder: string): Promise<{ urls: string[]; uploaded: string[] }> {
  const urls: string[] = []
  const uploaded: string[] = []
  try {
    for (let i = 0; i < draft.images.length; i++) {
      const img = draft.images[i]
      if (img.file) {
        const url = await uploadImage(img.file, folder, i)
        uploaded.push(url)
        urls.push(url)
      } else urls.push(img.url)
    }
  } catch (e) {
    await releaseMedia(uploaded.map((value) => ({ value })))
    throw e
  }
  return { urls, uploaded }
}

function productRow(draft: ProductDraft, status: ProductStatus, images: string[]) {
  const base = Number(draft.selling_price_lkr)
  const prices = draft.variants.map((v) => (v.price.trim() === '' ? base : Number(v.price)))
  return {
    name: draft.name.trim(),
    brand_name: strOrNull(draft.brand_name.trim()),
    category: CATEGORY_DB[draft.category],
    listing_type: 'new',
    model_number: strOrNull(draft.model_number.trim()),
    condition: draft.condition,
    description: strOrNull(draft.full_description.trim()),
    short_description: strOrNull(draft.short_description.trim()),
    starting_price_lkr: Math.min(base, ...prices),
    original_price_lkr: draft.original_price_lkr.trim() === '' ? null : Number(draft.original_price_lkr),
    images,
    main_image_url: images[0] ?? null,
    status,
    is_visible: draft.is_visible,
    is_published: isLive(status, draft.is_visible),
  }
}

export async function createProduct(draft: ProductDraft, status: ProductStatus): Promise<string> {
  const supabase = requireSupabase()
  const slug = `${slugify(draft.name)}-${randomId()}`
  const { urls: images, uploaded } = await resolveImages(draft, slug)
  const { data, error } = await supabase.from('products').insert({ ...productRow(draft, status, images), slug }).select('id').single()
  if (error) {
    await releaseMedia(uploaded.map((value) => ({ value }))) // no product row points at the new files: remove them
    fail(error, 'Could not create the product.')
  }
  const id = str(data.id)
  try {
    await saveVariants(id, draft, false)
    await saveSpecs(id, draft)
    await savePrivate(id, draft.private)
  } catch (e) {
    // Do not leave a half-created product behind.
    await supabase.from('product_variants').delete().eq('product_id', id)
    await supabase.from('product_specs').delete().eq('product_id', id)
    await supabase.from('product_private_details').delete().eq('product_id', id)
    await supabase.from('products').delete().eq('id', id)
    await releaseMedia(uploaded.map((value) => ({ value })))
    throw e
  }
  return id
}

export async function updateProduct(existing: StoreProduct, draft: ProductDraft, status: ProductStatus): Promise<void> {
  const supabase = requireSupabase()
  const { urls: images, uploaded } = await resolveImages(draft, existing.slug || existing.id)
  const { error } = await supabase.from('products').update(productRow(draft, status, images)).eq('id', existing.id)
  if (error) {
    await releaseMedia(uploaded.map((value) => ({ value })))
    fail(error, 'Could not update the product.')
  }
  await saveVariants(existing.id, draft, true)
  await saveSpecs(existing.id, draft)
  await savePrivate(existing.id, draft.private)
  // The record no longer points at the removed images: delete those files (the server keeps any file another record still uses).
  await releaseMedia(existing.images.filter((u) => !images.includes(u)).map((value) => ({ value })))
}

/** Show or hide on the website. Never deletes anything. */
export async function setVisibility(p: StoreProduct, visible: boolean): Promise<void> {
  const { error } = await requireSupabase().from('products')
    .update({ is_visible: visible, is_published: isLive(p.status, visible) }).eq('id', p.id)
  if (error) fail(error, 'Could not update website visibility.')
}

/** Publish, unpublish (back to draft) or archive. Archiving keeps every field and variant. */
export async function setStatus(p: StoreProduct, status: ProductStatus): Promise<void> {
  const visible = status === 'published' ? true : p.is_visible
  const { error } = await requireSupabase().from('products')
    .update({ status, is_visible: visible, is_published: isLive(status, visible) }).eq('id', p.id)
  if (error) fail(error, 'Could not update publication status.')
}

/** Sets stock per variant id. */
export async function updateStock(stock: Record<string, number>): Promise<void> {
  const supabase = requireSupabase()
  for (const [id, qty] of Object.entries(stock)) {
    const { error } = await supabase.from('product_variants').update({ stock_quantity: qty }).eq('id', id)
    if (error) fail(error, 'Could not update stock.')
  }
}

/** Replaces the image list (already uploaded URLs + new files) and updates the main image. */
export async function saveImages(p: StoreProduct, draftImages: ProductDraft['images']): Promise<void> {
  const { urls: images, uploaded } = await resolveImages({ images: draftImages } as ProductDraft, p.slug || p.id)
  const { error } = await requireSupabase().from('products').update({ images, main_image_url: images[0] ?? null }).eq('id', p.id)
  if (error) {
    await releaseMedia(uploaded.map((value) => ({ value })))
    fail(error, 'Could not save images.')
  }
  await releaseMedia(p.images.filter((u) => !images.includes(u)).map((value) => ({ value })))
}

/**
 * Permanent delete through the secure Edge Function: ONE database transaction removes the product, its variants, colours,
 * specifications/highlights and private details; its uploaded images are then removed from Storage unless another record still uses them.
 */
export async function deleteProduct(id: string): Promise<DeletionResult> {
  return deleteContent('product', id)
}
