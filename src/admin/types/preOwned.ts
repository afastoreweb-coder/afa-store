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
  availability: PhoneAvailability
  status: PhoneStatus
  /** null when the database has no stock value for this phone. */
  stock_quantity: number | null
  images: PhoneImage[]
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
