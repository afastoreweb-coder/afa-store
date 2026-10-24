import { supabase, isSupabaseConfigured } from './supabase'
import { IPHONE_18_PRO_MAX_PRODUCT_ID } from './productSpecs'
import { IPHONE_18_PRO_MAX_PATH } from '../data/routes'

/**
 * Data layer of the Compare section.
 * It reuses the project's Supabase client and the existing tables: products, product_colors, product_variants
 * (specifications come from product_specs through src/lib/productSpecs.ts, the same loader the Specifications section uses).
 *
 * The exact column names of products / product_colors / product_variants could not be verified from the project files
 * (only product_specs is referenced in code), so every field is read through a list of likely column names.
 * To change a name, edit the lists in the `K` object below. Nothing is ever invented: missing values stay missing.
 */

type Row = Record<string, unknown>

const K = {
  productName: ['name', 'title', 'model_name', 'model'],
  productSlug: ['slug'],
  productDesc: ['short_description', 'tagline', 'description', 'summary'],
  productImage: ['image_url', 'image', 'main_image', 'main_image_url', 'thumbnail_url', 'thumbnail', 'cover_image', 'hero_image', 'render_url', 'image_path'],
  publishedFlag: ['is_published', 'published', 'is_active', 'active', 'is_visible', 'visible'],
  publishedStatus: ['status', 'publish_status'],
  productKind: ['category', 'category_slug', 'product_type', 'type', 'family'],
  colorName: ['name', 'color_name', 'colour_name', 'color', 'colour', 'title', 'label'],
  colorHex: ['hex', 'hex_code', 'hex_value', 'color_hex', 'colour_hex', 'color_code', 'swatch'],
  colorImage: ['back_image_url', 'image_url', 'image', 'render_url', 'product_image', 'image_path', 'photo_url'],
  colorAvail: ['is_available', 'available', 'in_stock', 'is_active', 'active'],
  colorSort: ['sort_order', 'position', 'display_order', 'order'],
  variantStorage: ['storage', 'storage_capacity', 'capacity', 'storage_size', 'storage_gb', 'size'],
  variantPrice: ['price_lkr', 'price', 'selling_price', 'sale_price', 'amount'],
  variantStock: ['stock', 'stock_quantity', 'stock_qty', 'quantity', 'inventory', 'inventory_quantity'],
  variantAvail: ['is_available', 'available', 'in_stock', 'is_active', 'active'],
  variantColorId: ['color_id', 'product_color_id', 'colour_id'],
  variantColorName: ['color', 'color_name', 'colour', 'colour_name'],
}

/** Product pictures given as a file name live in this Storage bucket (full URLs and /public paths are used as they are). */
const IMAGE_BUCKET = 'product-images'

const pick = (r: Row, keys: string[]): unknown => {
  for (const k of keys) { const v = r[k]; if (v !== undefined && v !== null && v !== '') return v }
  return undefined
}
const asStr = (v: unknown): string => (typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '')
const asNum = (v: unknown): number | null => {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null
  if (typeof v === 'string') { const n = parseFloat(v.replace(/[^0-9.-]/g, '')); return Number.isFinite(n) ? n : null }
  return null
}
const asBool = (v: unknown): boolean | null => {
  if (typeof v === 'boolean') return v
  if (typeof v === 'number') return v !== 0
  if (typeof v === 'string') {
    const s = v.trim().toLowerCase()
    if (['true', 'yes', 'y', '1', 'available', 'in stock', 'in_stock'].includes(s)) return true
    if (['false', 'no', 'n', '0', 'unavailable', 'out of stock', 'out_of_stock', 'sold out'].includes(s)) return false
  }
  return null
}

function imageUrl(v: unknown): string | null {
  const s = asStr(v)
  if (!s) return null
  if (s.startsWith('/') || s.startsWith('http') || s.startsWith('data:')) return s
  if (!isSupabaseConfigured) return null
  return supabase.storage.from(IMAGE_BUCKET).getPublicUrl(s).data.publicUrl
}

/* ---------------- products ---------------- */

export interface CompareProduct {
  id: string
  name: string
  slug: string | null
  description: string | null
  imageUrl: string | null
  /** false only when the database says the product is not published */
  published: boolean
  /** category-like text when the table has one (used to keep non-phone products out of the picker) */
  kind: string | null
}

function isPublished(r: Row): boolean {
  const flag = asBool(pick(r, K.publishedFlag))
  if (flag !== null) return flag
  const status = asStr(pick(r, K.publishedStatus)).toLowerCase()
  if (status) return ['published', 'active', 'live', 'available', 'public'].includes(status)
  return true // the table has no publication column: nothing to filter on
}

function normalizeProduct(r: Row): CompareProduct | null {
  const id = asStr(r.id)
  const name = asStr(pick(r, K.productName))
  if (!id || !name) return null
  return {
    id, name,
    slug: asStr(pick(r, K.productSlug)) || null,
    description: asStr(pick(r, K.productDesc)) || null,
    imageUrl: imageUrl(pick(r, K.productImage)),
    published: isPublished(r),
    kind: asStr(pick(r, K.productKind)) || null,
  }
}

/** Every product row (RLS of the anon key applies). */
export async function fetchCatalog(): Promise<CompareProduct[]> {
  if (!isSupabaseConfigured) throw new Error('Supabase is not configured (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY are missing).')
  const { data, error } = await supabase.from('products').select('*')
  if (error) throw new Error(error.message)
  return ((data ?? []) as Row[]).map(normalizeProduct).filter((p): p is CompareProduct => p !== null)
}

export const BASE_PRODUCT_ID = IPHONE_18_PRO_MAX_PRODUCT_ID

/** Eligible for the "Add iPhone" picker: published, not the base model, and (if the table has a category) a phone. */
export function isPickable(p: CompareProduct): boolean {
  if (p.id === BASE_PRODUCT_ID || !p.published) return false
  if (p.kind && !/phone/i.test(p.kind)) return false
  return true
}

/** Existing detail routes. Only the iPhone 18 Pro Max page exists in App.tsx; add other products here when their pages exist. */
const DETAIL_ROUTES: Record<string, string> = { [BASE_PRODUCT_ID]: IPHONE_18_PRO_MAX_PATH }
export const detailPathFor = (p: CompareProduct): string | null => DETAIL_ROUTES[p.id] ?? null

/* ---------------- colours + variants ---------------- */

export interface ProductColor { id: string; name: string; hex: string | null; imageUrl: string | null; available: boolean | null }
export interface ProductVariant {
  id: string
  storage: string          // '' when the row has no storage value
  storageGb: number | null
  price: number | null
  stock: number | null
  available: boolean | null
  colorId: string | null
  colorName: string | null
}

function storageLabel(v: unknown): { label: string; gb: number | null } {
  if (typeof v === 'number') {
    if (v <= 8) return { label: `${v}TB`, gb: v * 1024 }
    return v >= 1024 && v % 1024 === 0 ? { label: `${v / 1024}TB`, gb: v } : { label: `${v}GB`, gb: v }
  }
  const s = asStr(v)
  if (!s) return { label: '', gb: null }
  const m = s.match(/^(\d+(?:\.\d+)?)\s*(tb|gb)?$/i)
  if (!m) return { label: s, gb: null }
  const n = parseFloat(m[1])
  const unit = (m[2] ?? (n <= 8 ? 'tb' : 'gb')).toUpperCase()
  return { label: `${n}${unit}`, gb: unit === 'TB' ? n * 1024 : n }
}

function toHex(v: unknown): string | null {
  const s = asStr(v)
  if (!s) return null
  if (/^#?[0-9a-f]{3,8}$/i.test(s)) return s.startsWith('#') ? s : `#${s}`
  return /^(rgb|hsl)a?\(/i.test(s) ? s : null
}

export interface ProductOptions { colors: ProductColor[]; variants: ProductVariant[] }

export async function fetchProductOptions(productId: string): Promise<ProductOptions> {
  const [c, v] = await Promise.all([
    supabase.from('product_colors').select('*').eq('product_id', productId),
    supabase.from('product_variants').select('*').eq('product_id', productId),
  ])
  if (c.error) throw new Error(`Colours: ${c.error.message}`)
  if (v.error) throw new Error(`Storage and prices: ${v.error.message}`)

  const colors = ((c.data ?? []) as Row[])
    .map((r, i): { color: ProductColor; sort: number } | null => {
      const name = asStr(pick(r, K.colorName))
      const id = asStr(r.id) || `${productId}-color-${i}`
      if (!name) return null
      return {
        color: { id, name, hex: toHex(pick(r, K.colorHex)), imageUrl: imageUrl(pick(r, K.colorImage)), available: asBool(pick(r, K.colorAvail)) },
        sort: asNum(pick(r, K.colorSort)) ?? i,
      }
    })
    .filter((x): x is { color: ProductColor; sort: number } => x !== null)
    .sort((a, b) => a.sort - b.sort)
    .map((x) => x.color)

  const variants = ((v.data ?? []) as Row[]).map((r, i): ProductVariant => {
    const st = storageLabel(pick(r, K.variantStorage))
    return {
      id: asStr(r.id) || `${productId}-variant-${i}`,
      storage: st.label, storageGb: st.gb,
      price: asNum(pick(r, K.variantPrice)),
      stock: asNum(pick(r, K.variantStock)),
      available: asBool(pick(r, K.variantAvail)),
      colorId: asStr(pick(r, K.variantColorId)) || null,
      colorName: asStr(pick(r, K.variantColorName)) || null,
    }
  }).sort((a, b) => (a.storageGb ?? Infinity) - (b.storageGb ?? Infinity))

  return { colors, variants }
}

/* ---------------- selection logic (pure) ---------------- */

export type Availability = 'in' | 'out' | 'unknown'
export interface Choice { colorId: string | null; storage: string | null }
export interface Resolved {
  color: ProductColor | null
  storageOptions: string[]
  storage: string | null
  variant: ProductVariant | null
  availability: Availability
}

const sameName = (a: string | null, b: string | null) => Boolean(a && b && a.trim().toLowerCase() === b.trim().toLowerCase())

/** Variants that belong to a colour. If the variants table does not reference colours at all, every variant applies. */
export function variantsForColor(variants: ProductVariant[], color: ProductColor | null): ProductVariant[] {
  const tied = variants.some((x) => x.colorId || x.colorName)
  if (!tied || !color) return variants
  return variants.filter((x) =>
    (!x.colorId && !x.colorName) || (x.colorId !== null && x.colorId === color.id) || sameName(x.colorName, color.name))
}

export function resolveSelection(opts: ProductOptions, choice: Choice): Resolved {
  const { colors, variants } = opts
  const color = colors.find((c) => c.id === choice.colorId) ?? colors.find((c) => c.available !== false) ?? colors[0] ?? null
  const pool = variantsForColor(variants, color)
  const storageOptions = Array.from(new Set(pool.map((x) => x.storage).filter(Boolean)))
  const storage = storageOptions.includes(choice.storage ?? '') ? choice.storage : storageOptions[0] ?? null
  const variant = (storage ? pool.find((x) => x.storage === storage) : pool[0]) ?? null

  let availability: Availability = 'unknown'
  if (variant) {
    if (variant.available === false || (variant.stock !== null && variant.stock <= 0)) availability = 'out'
    else if (variant.available === true || (variant.stock !== null && variant.stock > 0)) availability = 'in'
  }
  if (color?.available === false) availability = 'out'   // never report an unavailable colour as available
  return { color, storageOptions, storage, variant, availability }
}

const fmt = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 })
export const formatLkr = (n: number): string => `LKR ${fmt.format(n)}`
