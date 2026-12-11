import { formatPrice, productImageUrl, typeLabels, type IPhoneModel } from './iphones'
import type { MacModel } from './macs'

/** One shape for every product card and detail page (iPhones, Macs and future categories). */
export interface ProductColour {
  name: string
  swatch: string
  /** public image URL, or null when no image has been connected yet */
  image: string | null
}

export interface Product {
  id: string
  kind: 'iphone' | 'mac' | 'ipad' | 'watch' | 'airpods' | 'accessory'
  name: string
  /** Product model/SKU identifier supplied by the admin product form. */
  modelNumber?: string
  /** Full public product description, when supplied. */
  description?: string
  /** short line under the name */
  subtitle: string
  /** confirmed LKR price, or null = "Price coming soon" */
  price: number | null
  isNew?: boolean
  /** filter group: "Pro Max", "MacBook Air" ... */
  family: string
  colours: ProductColour[]
  /** every product image, main image first; used as fallback when a colour image is missing or fails to load */
  images?: string[]
  specs: { label: string; value: string }[]
  /**
   * Every specification the admin has published for this product (Supabase `product_specs` + variant storage), used only by
   * the product detail page. Listing cards keep using `specs`. Missing in local mode: the detail page then uses `specs`.
   */
  detailSpecs?: { label: string; value: string }[]
  /** Admin-configured product highlights (title + optional line), when the shop has entered any. */
  highlights?: ProductHighlight[]
  detailPath: string
}

export interface ProductHighlight {
  title: string
  text?: string
  /** icon name from lib/highlightIcons.ts chosen by the admin */
  icon?: string
}

/** Public label and page for each product category. */
export const CATEGORY_LINK: Record<Product['kind'], { label: string; to: string }> = {
  iphone: { label: 'iPhones', to: '/iphones' },
  mac: { label: 'Mac', to: '/store/mac' },
  ipad: { label: 'iPad', to: '/store/ipad' },
  watch: { label: 'Apple Watch', to: '/store/apple-watch' },
  airpods: { label: 'AirPods', to: '/store/airpods' },
  accessory: { label: 'Accessories', to: '/store/accessories' },
}

export const PRICE_SOON = 'Price coming soon'

export const hasConfirmedPrice = (p: { price: number | null }): p is { price: number } =>
  typeof p.price === 'number' && Number.isFinite(p.price) && p.price > 0

export const priceLabel = (p: Product): string => (hasConfirmedPrice(p) ? `From ${formatPrice(p.price)}` : PRICE_SOON)

/** IPhoneModel -> the shared Product card shape. */
export const productFromIPhone = (m: IPhoneModel): Product => ({
  id: m.id,
  kind: 'iphone',
  name: m.name,
  modelNumber: m.modelNumber,
  description: m.description,
  subtitle: m.headline,
  price: m.price,
  isNew: m.isNew,
  family: typeLabels[m.type],
  // A colour without an image gives null (placeholder), never the invalid URL "/products/".
  colours: m.colours.map((c) => ({ name: c.name, swatch: c.swatch, image: c.file ? productImageUrl(c.file) : null })),
  images: m.images,
  specs: [
    { label: 'Display', value: m.display },
    { label: 'Chip', value: m.chip },
    { label: 'Camera', value: m.camera },
  ],
  detailSpecs: m.specItems,
  highlights: m.highlights,
  detailPath: m.detailPath,
})

/** MacModel -> the shared Product card shape. */
export const productFromMac = (m: MacModel): Product => ({
  id: m.id,
  kind: 'mac',
  name: m.name,
  modelNumber: m.modelNumber,
  description: m.description,
  subtitle: m.headline,
  price: m.price,
  family: m.family,
  // A colour without an image shows the "Image coming soon" state instead of a broken /products/ URL.
  colours: m.colours.map((c) => ({ name: c.name, swatch: c.swatch, image: c.file ? productImageUrl(c.file) : null })),
  images: m.images,
  specs: [
    { label: 'Screen size', value: m.screen },
    { label: 'Chip', value: m.chip },
    // Optional specs only appear when the shop has entered them (never invented).
    ...(m.memory ? [{ label: 'Memory', value: m.memory }] : []),
    ...(m.storage ? [{ label: 'Storage', value: m.storage }] : []),
  ].filter((s) => s.value),
  detailSpecs: m.specItems,
  highlights: m.highlights,
  detailPath: m.detailPath,
})

/**
 * Related products: same category first (same family before other families), never the product itself.
 * `all` is the full product list from useCatalogue().allProducts.
 */
export const relatedProducts = (p: Product, all: Product[], count = 4): Product[] =>
  [...all.filter((x) => x.id !== p.id && x.kind === p.kind && x.family === p.family),
   ...all.filter((x) => x.id !== p.id && x.kind === p.kind && x.family !== p.family)].slice(0, count)
