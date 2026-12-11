import { BUSINESS } from '../data/contactDetails'
import { PRE_OWNED_PATH } from '../data/routes'
import { whatsappNumber } from './whatsapp'
import { normalizeCheckStatus } from '../types/preOwned'
import type { DeviceCheck, PreOwnedProduct, CheckStatus } from '../types/preOwned'

export { normalizeCheckStatus }

/** Format a price in Sri Lankan rupees. */
export function formatLkr(value: number): string {
  return `LKR ${Number(value || 0).toLocaleString('en-US')}`
}

/** Public route for an individual pre-owned phone. */
export function preOwnedPath(product: Pick<PreOwnedProduct, 'slug'>): string {
  return `${PRE_OWNED_PATH}/${encodeURIComponent(product.slug)}`
}

/** WhatsApp enquiry for one specific pre-owned phone. */
export function buildPreOwnedWhatsAppUrl(product: PreOwnedProduct): string {
  const message =
    `Hi ${BUSINESS.name}! I'm interested in the pre-owned ${product.name} (${product.storage}, ${product.color}) ` +
    `listed at ${formatLkr(product.price_lkr)}. Could you please confirm its availability and provide more details?`
  return `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`
}

/** General WhatsApp enquiry shown when the pre-owned catalogue is empty. */
export function buildGeneralPreOwnedWhatsAppUrl(): string {
  const message = `Hi ${BUSINESS.name}! I'd like to know which pre-owned iPhones are currently available.`
  return `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`
}

/** Open the contact form with the pre-owned enquiry subject and product context. */
export function buildPreOwnedEnquiryPath(product: PreOwnedProduct): string {
  const params = new URLSearchParams({
    subject: 'pre-owned',
    product: `${product.name} - ${product.storage} - ${product.color}`,
  })
  return `/contact?${params.toString()}`
}

export interface PreOwnedFilters {
  query: string
  model: string
  storage: string
  condition: string
  battery: string
  price: string
  sort: 'newest' | 'price-asc' | 'price-desc' | 'battery-desc'
}

export type PreOwnedSort = PreOwnedFilters['sort']

export const NO_FILTERS: PreOwnedFilters = {
  query: '',
  model: '',
  storage: '',
  condition: '',
  battery: '',
  price: '',
  sort: 'newest',
}

export const batteryOptions = [
  { id: '90-plus', label: '90% and above' },
  { id: '85-89', label: '85% – 89%' },
  { id: '80-84', label: '80% – 84%' },
  { id: 'below-80', label: 'Below 80%' },
]

export const preOwnedPriceRanges = [
  { id: 'under-100000', label: 'Under LKR 100,000' },
  { id: '100000-200000', label: 'LKR 100,000 – 200,000' },
  { id: '200000-300000', label: 'LKR 200,000 – 300,000' },
  { id: 'over-300000', label: 'Over LKR 300,000' },
]

export function filterPreOwned(products: PreOwnedProduct[], filters: PreOwnedFilters): PreOwnedProduct[] {
  const q = filters.query.trim().toLowerCase()
  const filtered = products.filter((p) => {
    if (q && ![p.name, p.storage, p.color, p.physical_condition].some((v) => String(v ?? '').toLowerCase().includes(q))) return false
    if (filters.model && p.name !== filters.model) return false
    if (filters.storage && p.storage !== filters.storage) return false
    if (filters.condition && p.physical_condition !== filters.condition) return false
    if (filters.battery) {
      const b = p.battery_health
      if (typeof b !== 'number') return false
      if (filters.battery === '90-plus' && b < 90) return false
      if (filters.battery === '85-89' && (b < 85 || b > 89)) return false
      if (filters.battery === '80-84' && (b < 80 || b > 84)) return false
      if (filters.battery === 'below-80' && b >= 80) return false
    }
    if (filters.price === 'under-100000' && p.price_lkr >= 100000) return false
    if (filters.price === '100000-200000' && (p.price_lkr < 100000 || p.price_lkr > 200000)) return false
    if (filters.price === '200000-300000' && (p.price_lkr < 200000 || p.price_lkr > 300000)) return false
    if (filters.price === 'over-300000' && p.price_lkr <= 300000) return false
    return true
  })

  switch (filters.sort) {
    case 'price-asc': return filtered.sort((a, b) => a.price_lkr - b.price_lkr)
    case 'price-desc': return filtered.sort((a, b) => b.price_lkr - a.price_lkr)
    case 'battery-desc': return filtered.sort((a, b) => (b.battery_health ?? -1) - (a.battery_health ?? -1))
    default: return filtered.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
  }
}

export function discountPercent(product: PreOwnedProduct): number | null {
  const previous = product.previous_price_lkr
  if (!previous || previous <= product.price_lkr) return null
  return Math.round(((previous - product.price_lkr) / previous) * 100)
}

export function recordedDeviceChecks(checks?: DeviceCheck[]): DeviceCheck[] {
  if (!Array.isArray(checks)) return []
  return checks
    .map((check) => ({ ...check, status: normalizeCheckStatus(check.status) as CheckStatus }))
    .filter((check) => check.status !== 'not_tested')
}

export function detailTabContent(product: PreOwnedProduct): Record<'checks' | 'specs' | 'report' | 'box', boolean> {
  return {
    checks: recordedDeviceChecks(product.device_checks).length > 0,
    specs: Boolean(product.specifications?.length),
    report: Boolean(product.condition_report?.length),
    box: Boolean(product.box_contents?.length),
  }
}

export function relatedPreOwned(product: PreOwnedProduct, all: PreOwnedProduct[]): PreOwnedProduct[] {
  return all
    .filter((item) => item.id !== product.id && item.availability !== 'sold')
    .sort((a, b) => Number(b.name === product.name) - Number(a.name === product.name))
    .slice(0, 4)
}

const RECENT_KEY = 'afa-preowned-recently-viewed'
const RECENT_LIMIT = 8

export function readRecent(): string[] {
  try {
    const value = window.localStorage.getItem(RECENT_KEY)
    const parsed: unknown = value ? JSON.parse(value) : []
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

export function rememberViewed(slug: string): void {
  try {
    const next = [slug, ...readRecent().filter((item) => item !== slug)].slice(0, RECENT_LIMIT)
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(next))
  } catch {
    // Storage can be unavailable in private browsing; recently viewed is non-essential.
  }
}
