import { formatPrice, iphoneModels, productImageUrl, typeLabels, type IPhoneModel } from './iphones'
import { macModels, type MacModel } from './macs'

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
  /** short line under the name */
  subtitle: string
  /** confirmed LKR price, or null = "Price coming soon" */
  price: number | null
  isNew?: boolean
  /** filter group: "Pro Max", "MacBook Air" ... */
  family: string
  colours: ProductColour[]
  specs: { label: string; value: string }[]
  detailPath: string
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

const fromIPhone = (m: IPhoneModel): Product => ({
  id: m.id,
  kind: 'iphone',
  name: m.name,
  subtitle: m.headline,
  price: m.price,
  isNew: m.isNew,
  family: typeLabels[m.type],
  colours: m.colours.map((c) => ({ name: c.name, swatch: c.swatch, image: productImageUrl(c.file) })),
  specs: [
    { label: 'Display', value: m.display },
    { label: 'Chip', value: m.chip },
    { label: 'Camera', value: m.camera },
  ],
  detailPath: m.detailPath,
})

const fromMac = (m: MacModel): Product => ({
  id: m.id,
  kind: 'mac',
  name: m.name,
  subtitle: m.headline,
  price: m.price,
  family: m.family,
  colours: m.colours.map((c) => ({ name: c.name, swatch: c.swatch, image: productImageUrl(c.file) })),
  specs: [
    { label: 'Screen size', value: m.screen },
    { label: 'Chip', value: m.chip },
  ],
  detailPath: m.detailPath,
})

export const iphoneProducts: Product[] = iphoneModels.map(fromIPhone)
export const macProducts: Product[] = macModels.map(fromMac)
/**
 * Future categories. No real product details have been supplied yet, so these stay empty (the pages show an
 * empty state). Add verified records here, or load them from Supabase later; the pages pick them up automatically.
 */
export const ipadProducts: Product[] = []
export const watchProducts: Product[] = []
export const airpodsProducts: Product[] = []
export const accessoryProducts: Product[] = []

export const allProducts: Product[] = [
  ...iphoneProducts,
  ...macProducts,
  ...ipadProducts,
  ...watchProducts,
  ...airpodsProducts,
  ...accessoryProducts,
]

export const relatedProducts = (p: Product, count = 4): Product[] =>
  [...allProducts.filter((x) => x.id !== p.id && x.kind === p.kind && x.family === p.family),
   ...allProducts.filter((x) => x.id !== p.id && x.kind === p.kind && x.family !== p.family)].slice(0, count)
