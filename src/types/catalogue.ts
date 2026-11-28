/**
 * Backend-ready data model for the catalogue, homepage hero and promotional banners.
 *
 * These are plain types: nothing here talks to Supabase. They describe the shape the future Supabase tables will
 * be mapped to, so the UI can be switched from local data to live data without changing components.
 * Field names are camelCase; map them from the real column names after the actual schema has been inspected.
 *
 * They deliberately have different names from the legacy `Product` in data/products.ts, which the current UI still uses.
 */

export type ProductCategory = 'iphone' | 'ipad' | 'mac' | 'watch' | 'airpods' | 'accessory'

/** Public stock: only these two values are ever shown to visitors. Exact quantities are owner-only. */
export type PublicStockStatus = 'in_stock' | 'out_of_stock'

export type PublishStatus = 'draft' | 'published' | 'archived'

export interface ProductImage {
  id: string
  url: string
  alt: string
  /** gallery order, ascending */
  sortOrder: number
  /** set when the image belongs to one colour */
  colourId?: string
  isMain?: boolean
}

export interface ProductColour {
  id: string
  name: string
  /** CSS colour for the swatch */
  value: string
}

/** One purchasable combination. Variants reference colours and images instead of copying them. */
export interface ProductVariant {
  id: string
  productId: string
  colourId?: string
  /** storage size or any category-specific configuration, e.g. "256GB", "45 mm", "M5 / 16GB" */
  configuration?: string
  /** LKR; null = unknown, show "Price on enquiry" */
  priceLkr: number | null
  imageId?: string
  available: boolean
  /** owner-only; must never be rendered on the public site */
  stockQuantity?: number
}

/** Category-specific specs without forcing phone fields onto other categories. */
export interface SpecGroup {
  title: string
  items: { label: string; value: string }[]
}

export interface CatalogueProduct {
  id: string
  name: string
  category: ProductCategory
  /** model family used by filters, e.g. "Pro Max", "MacBook Air" */
  family?: string
  headline?: string
  description?: string
  colours: ProductColour[]
  images: ProductImage[]
  variants: ProductVariant[]
  specs: SpecGroup[]
  publishStatus: PublishStatus
  featured: boolean
  stockStatus: PublicStockStatus
  createdAt: string
  updatedAt: string
}

// ---------------------------------------------------------------- homepage hero

/** One of the (up to five) phone positions in the hero slider. It points at a product; it never copies one. */
export interface HeroSlot {
  id: string
  /** 0-based position; reordering rewrites this */
  position: number
  productId: string
  /** optional colour variant whose image is shown */
  colourId?: string
  /** optional explicit image override */
  imageId?: string
  enabled: boolean
}

export interface HeroLink {
  label: string
  /** internal path ("/iphones") or full https URL */
  href: string
}

export interface HeroConfig {
  id: string
  /** product whose headline/description drive the hero text, when no custom text is set */
  featuredProductId?: string
  headline?: string
  description?: string
  primaryCta: HeroLink
  secondaryCta: HeroLink
  /** at most HERO_MAX_SLOTS */
  slots: HeroSlot[]
  updatedAt: string
}

export const HERO_MAX_SLOTS = 5

// ---------------------------------------------------------------- promotional banners


export type BannerCategory =
  | 'iphone'
  | 'ipad'
  | 'mac'
  | 'watch'
  | 'airpods'
  | 'accessory'
  | 'general'

export interface BannerFeature {
  label: string
  description: string
  icon: string
}

export interface Banner {
  id: string
  title: string
  subtitle?: string
  tagline?: string
  description?: string

  imageUrl: string
  mobileImageUrl?: string
  imageAlt: string

  category: BannerCategory
  destinationUrl: string
  buttonText: string

  highlights: string[]
  features: BannerFeature[]
  storageOptions: string[]

  displayOrder: number
  active: boolean
  publishStatus: PublishStatus

  startsAt?: string
  endsAt?: string
}
