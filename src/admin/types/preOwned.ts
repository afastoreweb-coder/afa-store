/** Data contracts for the admin Pre-Owned Phones page. Field names follow the storefront's PreOwnedProduct type (src/types/preOwned.ts). */

export type PhoneAvailability = 'in_stock' | 'reserved' | 'sold'
export type PhoneStatus = 'published' | 'draft' | 'archived'
export type PhoneTab = 'all' | 'in_stock' | 'sold' | 'archived'
export type PhoneStockFilter = 'all' | 'available' | 'none'

/** Grades offered when updating a phone's condition. */
export const PHONE_CONDITIONS = ['Like New', 'Excellent', 'Good', 'Used'] as const
export const PHONE_STATUSES: PhoneStatus[] = ['published', 'draft', 'archived']

export interface PhoneImage { src: string; alt: string; label?: string }

export interface AdminPhone {
  id: string
  slug: string
  /** Model name, e.g. "iPhone 14 Pro" */
  name: string
  storage: string
  color: string
  imei: string | null
  price_lkr: number
  previous_price_lkr: number | null
  battery_health: number | null
  physical_condition: string
  warranty: string | null
  sim: string | null
  description: string | null
  release_year: number | null
  availability: PhoneAvailability
  status: PhoneStatus
  /** null when the database has no stock value for this phone. */
  stock_quantity: number | null
  images: PhoneImage[]
  /** Resolved public URL used by the admin video preview. */
  video_url: string | null
  /** Bucket-relative path persisted in pre_owned_products.video_path. */
  video_path: string | null
  created_at: string | null
}

/** Fields an owner can change from the quick-edit dialogs. */
export type PhonePatch = Partial<Pick<AdminPhone,
  'name' | 'storage' | 'color' | 'imei' | 'battery_health' | 'physical_condition' | 'price_lkr' | 'previous_price_lkr' | 'stock_quantity'>>

export const inTab = (p: AdminPhone, tab: PhoneTab): boolean => {
  if (tab === 'all') return true
  if (tab === 'archived') return p.status === 'archived'
  return p.status !== 'archived' && p.availability === (tab === 'sold' ? 'sold' : 'in_stock')
}

export type BatteryTone = 'good' | 'mid' | 'low' | 'none'
export const batteryTone = (n: number | null): BatteryTone => (n === null ? 'none' : n >= 85 ? 'good' : n >= 70 ? 'mid' : 'low')

export const BATTERY_RANGES = [
  { id: '90', label: '90% and above', test: (n: number) => n >= 90 },
  { id: '80', label: '80% – 89%', test: (n: number) => n >= 80 && n < 90 },
  { id: '70', label: '70% – 79%', test: (n: number) => n >= 70 && n < 80 },
  { id: 'low', label: 'Below 70%', test: (n: number) => n < 70 },
] as const

/**
 * Everything the Add / Edit Pre-Owned Phone form collects (basic info, four condition fields, one description, inventory, media and the private IMEI). Numeric fields stay as the text the owner typed so the service can
 * validate and parse them in one place. `images` are drafts (new files); the first one is the main image.
 */
export interface NewPhoneInput {
  name: string
  storage: string
  color: string
  price_lkr: string
  previous_price_lkr: string
  battery_health: string
  physical_condition: string
  warranty: string
  sim: string
  description: string
  release_year: string
  /** Private: saved in pre_owned_private_details, never in the public table. */
  imei: string
  stock_quantity: string
  availability: PhoneAvailability
  status: PhoneStatus
  images: { key: string; src: string; file?: File; label?: string }[]
  /** Optional video chosen in the form; uploaded when the phone is created. */
  video: { src: string; file: File } | null
}

export type NewPhoneField =
  | 'name' | 'storage' | 'color' | 'price_lkr' | 'previous_price_lkr' | 'battery_health' | 'physical_condition'
  | 'release_year' | 'imei' | 'stock_quantity' | 'images' | 'video'
export type NewPhoneErrors = Partial<Record<NewPhoneField, string>>
