import type { Banner, CatalogueProduct, HeroConfig, HeroSlot, ProductVariant, PublicStockStatus } from '../types/catalogue'
import { HERO_MAX_SLOTS } from '../types/catalogue'

/** A destination is usable if it is an internal path or an http(s) URL. Anything else (javascript:, empty) is ignored. */
export function isValidDestination(url: string | undefined | null): url is string {
  if (!url) return false
  const t = url.trim()
  return (t.startsWith('/') && !t.startsWith('//')) || /^https?:\/\//i.test(t)
}

/** True when the banner may be shown publicly right now: active, published, inside its schedule. */
export function isBannerLive(b: Banner, now: Date = new Date()): boolean {
  if (!b.active || b.publishStatus !== 'published') return false
  const t = now.getTime()
  if (b.startsAt && Date.parse(b.startsAt) > t) return false
  if (b.endsAt && Date.parse(b.endsAt) < t) return false
  return true
}

export const liveBanners = (banners: Banner[], now?: Date): Banner[] =>
  banners.filter((b) => isBannerLive(b, now)).sort((a, b) => a.displayOrder - b.displayOrder)

/** The call-to-action arrow only makes sense when the banner has a usable destination. */
export const showBannerArrow = (b: Banner): boolean => isValidDestination(b.destinationUrl)

/** Only published products are public. */
export const isPublicProduct = (p: CatalogueProduct): boolean => p.publishStatus === 'published'

/** Hero slots to render: enabled, pointing at a published product, in order, at most five. Missing products are skipped. */
export function resolveHeroSlots(config: HeroConfig | null, products: CatalogueProduct[]): HeroSlot[] {
  if (!config) return []
  const publicIds = new Set(products.filter(isPublicProduct).map((p) => p.id))
  return [...config.slots]
    .filter((s) => s.enabled && publicIds.has(s.productId))
    .sort((a, b) => a.position - b.position)
    .slice(0, HERO_MAX_SLOTS)
}

/** Price text for a variant; unknown prices never become 0. */
export function variantPriceLabel(v: ProductVariant | undefined, format: (n: number) => string): string {
  return v && typeof v.priceLkr === 'number' && v.priceLkr > 0 ? format(v.priceLkr) : 'Price on enquiry'
}

export const publicStockLabel = (s: PublicStockStatus): string => (s === 'in_stock' ? 'In Stock' : 'Out of Stock')
