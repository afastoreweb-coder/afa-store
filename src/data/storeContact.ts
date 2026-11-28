import { requireSupabase } from '../lib/supabase'
import { STORE_SETTINGS_ID, STORE_SETTINGS_TABLE } from './storeSettings'

/**
 * Contact & social settings. They live in the SAME single `store_settings` row as General Information (id = 1), so there is
 * one store profile and no duplicate records. The extra columns come from supabase/migrations/202611170004_contact_social_settings.sql.
 * Overlap with General Information: contact_phone = primary phone, business_email = email, whatsapp_number = WhatsApp number,
 * store_address = address.
 */
export const CONTACT_COLUMNS = [
  'id', 'contact_phone', 'alt_phone', 'business_email', 'whatsapp_enabled', 'whatsapp_number', 'whatsapp_message',
  'facebook_url', 'facebook_enabled', 'instagram_url', 'instagram_enabled', 'tiktok_url', 'tiktok_enabled', 'youtube_url', 'youtube_enabled',
  'store_address', 'google_maps_url', 'show_contact_info', 'show_social_icons', 'show_store_location', 'show_business_hours', 'store_open', 'open_time', 'close_time', 'temporary_closed_until', 'business_hours', 'updated_at',
].join(', ')

export type SocialKey = 'facebook' | 'instagram' | 'tiktok' | 'youtube'
export const SOCIAL_KEYS: SocialKey[] = ['facebook', 'instagram', 'tiktok', 'youtube']
export const SOCIAL_LABEL: Record<SocialKey, string> = { facebook: 'Facebook', instagram: 'Instagram', tiktok: 'TikTok', youtube: 'YouTube' }
const SOCIAL_HOSTS: Record<SocialKey, string[]> = {
  facebook: ['facebook.com', 'fb.com', 'fb.me'],
  instagram: ['instagram.com', 'instagr.am'],
  tiktok: ['tiktok.com'],
  youtube: ['youtube.com', 'youtu.be'],
}

export interface ContactRow {
  id: number
  contact_phone: string
  alt_phone: string | null
  business_email: string
  whatsapp_enabled: boolean
  whatsapp_number: string | null
  whatsapp_message: string
  facebook_url: string | null; facebook_enabled: boolean
  instagram_url: string | null; instagram_enabled: boolean
  tiktok_url: string | null; tiktok_enabled: boolean
  youtube_url: string | null; youtube_enabled: boolean
  store_address: string | null
  google_maps_url: string | null
  show_contact_info: boolean
  show_social_icons: boolean
  show_store_location: boolean
  show_business_hours: boolean
  store_open: boolean
  open_time: string
  close_time: string
  temporary_closed_until: string | null
  business_hours: Record<string, { enabled: boolean; open: string; close: string }>
  updated_at: string
}

/** Returns the saved row, or null if the store profile has not been created yet (General Information not saved). */
export async function fetchStoreContact(): Promise<ContactRow | null> {
  const { data, error } = await requireSupabase().from(STORE_SETTINGS_TABLE).select(CONTACT_COLUMNS).eq('id', STORE_SETTINGS_ID).maybeSingle()
  if (error) throw new Error(error.message)
  return (data as ContactRow | null) ?? null
}

/* ---------- helpers shared by the admin page and the storefront ---------- */

/** Adds https:// when the scheme is missing, then returns a normalised URL string or null if it cannot be parsed. */
export function normalizeUrl(raw: string): string | null {
  const v = raw.trim()
  if (!v) return null
  try {
    const u = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(v) ? v : `https://${v}`)
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null
    if (!u.hostname.includes('.')) return null
    return u.toString()
  } catch { return null }
}

const hostMatches = (host: string, domains: string[]) => domains.some((d) => host === d || host.endsWith(`.${d}`))

export function normalizeSocialUrl(key: SocialKey, raw: string): string | null {
  const n = normalizeUrl(raw)
  if (!n) return null
  return hostMatches(new URL(n).hostname.toLowerCase(), SOCIAL_HOSTS[key]) ? n : null
}

/** Accepts Google Maps links: google.com/maps (any Google domain), maps.google.com, maps.app.goo.gl, goo.gl/maps and g.page. */
export function normalizeMapsUrl(raw: string): string | null {
  const n = normalizeUrl(raw)
  if (!n) return null
  const u = new URL(n)
  const h = u.hostname.toLowerCase()
  const isGoogle = /(^|\.)google\.[a-z.]+$/.test(h)
  const ok = (isGoogle && (h.startsWith('maps.') || u.pathname.startsWith('/maps'))) || h === 'maps.app.goo.gl' || (h === 'goo.gl' && u.pathname.startsWith('/maps')) || h === 'g.page'
  return ok ? n : null
}

/** Sri Lankan national number (9 digits, no leading 0) from a stored value such as "+94 77 123 4567" or "077 123 4567"; null if it is not Sri Lankan. */
export function parseSlNumber(stored: string | null | undefined): string | null {
  const d = (stored ?? '').replace(/\D/g, '')
  if (!d) return null
  if (d.length === 11 && d.startsWith('94')) return /^[1-9]/.test(d.slice(2)) ? d.slice(2) : null
  if (d.length === 10 && d.startsWith('0')) return d.slice(1)
  if (d.length === 9 && /^[1-9]/.test(d)) return d
  return null
}
export const isValidSlNational = (digits: string) => /^[1-9]\d{8}$/.test(digits)
export const formatSlNational = (d: string) => d.length === 9 ? `${d.slice(0, 2)} ${d.slice(2, 5)} ${d.slice(5)}` : d
export const formatSlInternational = (d: string) => `+94 ${formatSlNational(d)}`

/** https://wa.me/94771234567?text=... (null if the number is not a valid Sri Lankan number). */
export function whatsappLink(national: string, message: string): string | null {
  if (!isValidSlNational(national)) return null
  const text = message.trim()
  return `https://wa.me/94${national}${text ? `?text=${encodeURIComponent(text)}` : ''}`
}

export function mapsOpenUrl(mapsUrl: string | null | undefined, address: string | null | undefined): string | null {
  const m = mapsUrl ? normalizeMapsUrl(mapsUrl) : null
  if (m) return m
  const a = (address ?? '').trim()
  return a ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(a)}` : null
}

/* ---------- storefront view ---------- */

export interface PublicContact {
  /** null when "Show contact information" is off. */
  contact: { phone: string; altPhone: string | null; email: string } | null
  /** null when WhatsApp is disabled or the number is invalid. Independent of the contact-info switch (product-card enquiries). */
  whatsappUrl: string | null
  /** Only enabled platforms with valid URLs, and empty when "Show social media icons" is off. */
  socials: { key: SocialKey; label: string; url: string }[]
  /** null when "Show store location" is off or nothing is configured. */
  location: { address: string | null; mapsUrl: string | null } | null
}

/** Applies the display switches and validation, so the storefront renders exactly what the admin chose to show. */
export function toPublicContact(row: ContactRow): PublicContact {
  const n = parseSlNumber(row.whatsapp_number)
  const socials = row.show_social_icons
    ? SOCIAL_KEYS.flatMap((key) => {
        const enabled = row[`${key}_enabled`]
        const url = enabled ? normalizeSocialUrl(key, row[`${key}_url`] ?? '') : null
        return url ? [{ key, label: SOCIAL_LABEL[key], url }] : []
      })
    : []
  const mapsUrl = row.google_maps_url ? normalizeMapsUrl(row.google_maps_url) : null
  const address = row.store_address?.trim() || null
  return {
    contact: row.show_contact_info ? { phone: row.contact_phone, altPhone: row.alt_phone?.trim() || null, email: row.business_email } : null,
    whatsappUrl: row.whatsapp_enabled && n ? whatsappLink(n, row.whatsapp_message) : null,
    socials,
    location: row.show_store_location && (address || mapsUrl) ? { address, mapsUrl } : null,
  }
}

export async function fetchPublicContact(): Promise<PublicContact | null> {
  const row = await fetchStoreContact()
  return row ? toPublicContact(row) : null
}
