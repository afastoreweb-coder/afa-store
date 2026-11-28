import { DEVICE_CHECK_FIELDS, type DeviceCheck, type PreOwnedProduct } from '../types/preOwned'
import { PRE_OWNED_PATH } from '../data/routes'
import { whatsappNumber } from './whatsapp'

export const formatLkr = (n: number): string => `LKR ${n.toLocaleString('en-US')}`

export const preOwnedPath = (p: Pick<PreOwnedProduct, 'slug'>): string => `${PRE_OWNED_PATH}/${p.slug}`

/** Discount percentage, only when a real previous price higher than the current price is supplied. */
export function discountPercent(p: PreOwnedProduct): number | null {
  const prev = p.previous_price_lkr
  if (!prev || prev <= p.price_lkr) return null
  return Math.round(((prev - p.price_lkr) / prev) * 100)
}

/** The message sent with every pre-owned enquiry: model, storage, colour and the product identifier. */
export function enquiryText(p: PreOwnedProduct): string {
  return (
    `Hi AFA Store! I'm interested in the pre-owned ${p.name} (${p.storage}, ${p.color}), ` +
    `${formatLkr(p.price_lkr)}. Product ref: ${p.id}. Is it still available?`
  )
}

export const buildPreOwnedWhatsAppUrl = (p: PreOwnedProduct): string =>
  `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(enquiryText(p))}`

/** Contact-page link for Enquire Now: preselects the Pre-Owned topic and prefills the message. */
export const buildPreOwnedEnquiryPath = (p: PreOwnedProduct): string =>
  `/contact?subject=pre-owned&message=${encodeURIComponent(enquiryText(p))}`

/** Contact-page-free general enquiry, used by the empty catalogue state. */
export const buildGeneralPreOwnedWhatsAppUrl = (): string =>
  `https://wa.me/${whatsappNumber}?text=${encodeURIComponent('Hi AFA Store! Which pre-owned iPhones do you have available at the moment?')}`

/**
 * The full inspection list for the product page: every standard component in order, then any extra components the owner added.
 * A standard component the owner has not recorded is shown as "Not Tested". Nothing is ever assumed to be working.
 * Returns an empty list when no inspection was recorded at all, so the page can say so instead of listing 18 untested items.
 */
export function completeDeviceChecks(checks: DeviceCheck[] | undefined): DeviceCheck[] {
  if (!checks || checks.length === 0) return []
  const byKey = new Map(checks.map((c) => [c.key, c]))
  const standard = DEVICE_CHECK_FIELDS.map((f) => byKey.get(f.key) ?? { key: f.key, label: f.label, status: 'not_tested' as const })
  const known = new Set<string>(DEVICE_CHECK_FIELDS.map((f) => f.key))
  return [...standard, ...checks.filter((c) => !known.has(c.key))]
}

/* ---------------------------------------------------------------- filters */

export type PreOwnedSort = 'newest' | 'price-asc' | 'price-desc' | 'battery-desc'

export const batteryOptions = [
  { id: '90', label: '90% and above', test: (b: number) => b >= 90 },
  { id: '85', label: '85% to 89%', test: (b: number) => b >= 85 && b < 90 },
  { id: '80', label: '80% to 84%', test: (b: number) => b >= 80 && b < 85 },
  { id: 'low', label: 'Below 80%', test: (b: number) => b < 80 },
]

export const preOwnedPriceRanges = [
  { id: 'u200', label: 'Under LKR 200,000', test: (n: number) => n < 200000 },
  { id: '200-300', label: 'LKR 200,000 to 300,000', test: (n: number) => n >= 200000 && n <= 300000 },
  { id: 'o300', label: 'Over LKR 300,000', test: (n: number) => n > 300000 },
]

export interface PreOwnedFilters {
  query: string
  model: string
  storage: string
  condition: string
  battery: string
  price: string
  sort: PreOwnedSort
}

export const NO_FILTERS: PreOwnedFilters = { query: '', model: '', storage: '', condition: '', battery: '', price: '', sort: 'newest' }

export function filterPreOwned(items: PreOwnedProduct[], f: PreOwnedFilters): PreOwnedProduct[] {
  const words = f.query.toLowerCase().split(/\s+/).filter(Boolean)
  const battery = batteryOptions.find((b) => b.id === f.battery)
  const price = preOwnedPriceRanges.find((r) => r.id === f.price)
  const out = items.filter((p) => {
    if (words.length) {
      const hay = `${p.name} ${p.storage} ${p.color} ${p.physical_condition}`.toLowerCase()
      if (!words.every((w) => hay.includes(w))) return false
    }
    if (f.model && p.name !== f.model) return false
    if (f.storage && p.storage !== f.storage) return false
    if (f.condition && p.physical_condition !== f.condition) return false
    if (battery && !(typeof p.battery_health === 'number' && battery.test(p.battery_health))) return false
    if (price && !price.test(p.price_lkr)) return false
    return true
  })
  const sorted = [...out]
  if (f.sort === 'price-asc') sorted.sort((a, b) => a.price_lkr - b.price_lkr)
  else if (f.sort === 'price-desc') sorted.sort((a, b) => b.price_lkr - a.price_lkr)
  else if (f.sort === 'battery-desc') sorted.sort((a, b) => (b.battery_health ?? -1) - (a.battery_health ?? -1))
  else sorted.sort((a, b) => b.created_at.localeCompare(a.created_at))
  return sorted
}

/** Other pre-owned phones for the "Related" row: same model family first, then the rest by closest price. */
export function relatedPreOwned(current: PreOwnedProduct, all: PreOwnedProduct[], limit = 3): PreOwnedProduct[] {
  return all
    .filter((p) => p.id !== current.id)
    .sort((a, b) => Math.abs(a.price_lkr - current.price_lkr) - Math.abs(b.price_lkr - current.price_lkr))
    .slice(0, limit)
}

/* ---------------------------------------------------------------- recently viewed (per browser) */

const RECENT_KEY = 'istore.preOwned.recent'

export function readRecent(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]') as unknown
    return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

export function rememberViewed(slug: string): void {
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify([slug, ...readRecent().filter((s) => s !== slug)].slice(0, 6)))
  } catch {
    /* storage unavailable: recently viewed simply stays empty */
  }
}
