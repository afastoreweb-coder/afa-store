/** Data contracts for the admin Products Management page. */

export type ProductCategory = 'iPhone' | 'Mac' | 'iPad' | 'Apple Watch' | 'AirPods' | 'Accessories'
export type ProductStatus = 'published' | 'draft' | 'archived'
export type ProductCondition = 'brand_new'
export type StockFilter = 'all' | 'in_stock' | 'low_stock' | 'out_of_stock'
export type StockState = 'in' | 'low' | 'out'

/** A product with this many units or fewer (but more than zero) is "Low Stock". */
export const LOW_STOCK_THRESHOLD = 5

export const PRODUCT_CATEGORIES: ProductCategory[] = ['iPhone', 'Mac', 'iPad', 'Apple Watch', 'AirPods', 'Accessories']
export const PRODUCT_STATUSES: ProductStatus[] = ['published', 'draft', 'archived']

/** Plural labels used on the category cards and sidebar. */
export const CATEGORY_PLURAL: Record<ProductCategory, string> = {
  iPhone: 'iPhones', Mac: 'Mac', iPad: 'iPad', 'Apple Watch': 'Apple Watch', AirPods: 'AirPods', Accessories: 'Accessories',
}
/** URL value used by the sidebar (?category=iphone). */
export const CATEGORY_SLUG: Record<ProductCategory, string> = {
  iPhone: 'iphone', Mac: 'mac', iPad: 'ipad', 'Apple Watch': 'apple-watch', AirPods: 'airpods', Accessories: 'accessories',
}
/** Value stored in the existing `products.category` column (the storefront reads these same values). */
export const CATEGORY_DB: Record<ProductCategory, string> = {
  iPhone: 'iphone', Mac: 'mac', iPad: 'ipad', 'Apple Watch': 'watch', AirPods: 'airpods', Accessories: 'accessory',
}

export function categoryFromSlug(slug: string | null): ProductCategory | null {
  return PRODUCT_CATEGORIES.find((c) => CATEGORY_SLUG[c] === slug) ?? null
}

export interface ProductVariant {
  id: string
  /** Storage or configuration, e.g. "256 GB". */
  label: string
  colour: string
  selling_price_lkr: number
  stock_quantity: number
  sku: string
}

/**
 * One specification row. Rows are free-form (any name, any value) and ordered; `visible` controls the public product page.
 * `ref` links a row to one of the legacy `product_specs` JSON keys (display / camera / performance) so storefront features
 * that still read those keys keep working.
 */
export interface SpecItem {
  label: string
  value: string
  visible: boolean
  ref?: { group: 'display' | 'camera' | 'performance'; key: string }
}

/** One product highlight shown beside the main product information. `icon` is a name from lib/highlightIcons.ts. */
export interface HighlightItem {
  title: string
  text: string
  icon: string
  visible: boolean
}

export interface StoreProduct {
  id: string
  slug: string
  brand_name: string
  name: string
  category: ProductCategory
  model_number: string | null
  condition: ProductCondition
  /** Starting price (the `products.starting_price_lkr` column). */
  selling_price_lkr: number
  original_price_lkr: number | null
  short_description: string | null
  full_description: string | null
  status: ProductStatus
  is_visible: boolean
  variants: ProductVariant[]
  images: string[]
  main_image_url: string | null
  specs: SpecItem[]
  highlights: HighlightItem[]
  created_at: string | null
}

/** Owner-only fields. Stored in `product_private_details`, never in the public `products` table. */
export interface PrivateDetails {
  purchase_cost_lkr: string
  purchase_details: string
  supplier_information: string
  admin_description: string
  private_admin_notes: string
}

export interface VariantDraft {
  /** Local React key. */
  key: string
  /** Database id when the variant already exists. */
  id?: string
  label: string
  colour: string
  /** Blank = use the product's selling price. */
  price: string
  stock: string
  sku: string
}

export interface SpecDraft extends SpecItem {
  /** Local React key. */
  key: string
}

export interface HighlightDraft extends HighlightItem {
  /** Local React key. */
  key: string
}

export interface ImageDraft {
  key: string
  /** Public URL (existing image) or object URL (new file preview). */
  url: string
  /** Present only for images that still need uploading. */
  file?: File
}

export interface ProductDraft {
  brand_name: string
  name: string
  category: ProductCategory
  model_number: string
  condition: ProductCondition
  selling_price_lkr: string
  original_price_lkr: string
  variants: VariantDraft[]
  images: ImageDraft[]
  short_description: string
  full_description: string
  specs: SpecDraft[]
  highlights: HighlightDraft[]
  status: ProductStatus
  is_visible: boolean
  private: PrivateDetails
}

let keySeed = 0
export const newKey = () => `k${Date.now().toString(36)}${(keySeed++).toString(36)}`

export function emptyVariant(): VariantDraft {
  return { key: newKey(), label: '', colour: '', price: '', stock: '0', sku: '' }
}

export const EMPTY_PRIVATE: PrivateDetails = {
  purchase_cost_lkr: '', purchase_details: '', supplier_information: '', admin_description: '', private_admin_notes: '',
}

export function emptyDraft(category: ProductCategory = 'iPhone'): ProductDraft {
  return {
    brand_name: 'Apple', name: '', category, model_number: '', condition: 'brand_new',
    selling_price_lkr: '', original_price_lkr: '', variants: [emptyVariant()], images: [],
    short_description: '', full_description: '', specs: [], highlights: [], status: 'draft', is_visible: true,
    private: { ...EMPTY_PRIVATE },
  }
}

export const stockOf = (p: StoreProduct): number => p.variants.reduce((n, v) => n + (Number(v.stock_quantity) || 0), 0)

export function stockState(qty: number): StockState {
  return qty <= 0 ? 'out' : qty <= LOW_STOCK_THRESHOLD ? 'low' : 'in'
}
