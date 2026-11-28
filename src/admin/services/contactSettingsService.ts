import { requireSupabase } from '../../lib/supabase'
import { STORE_SETTINGS_ID, STORE_SETTINGS_TABLE } from '../../data/storeSettings'
import { CONTACT_COLUMNS, SOCIAL_KEYS, SOCIAL_LABEL, formatSlInternational, isValidSlNational, normalizeMapsUrl, normalizeSocialUrl, parseSlNumber } from '../../data/storeContact'
import type { ContactRow, SocialKey } from '../../data/storeContact'

/**
 * Persistence for Contacts & Social Media. Updates the existing single store_settings row (id = 1); authorisation is enforced
 * by RLS (supabase/migrations/202611170003 and 202611170004). No service-role key is used.
 */
export const MESSAGE_MAX = 200
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export interface ContactForm {
  whatsapp_enabled: boolean
  /** Sri Lankan national number as typed (the +94 prefix is fixed in the UI). */
  whatsapp_number: string
  whatsapp_message: string
  contact_phone: string
  alt_phone: string
  business_email: string
  social: Record<SocialKey, { url: string; enabled: boolean }>
  store_address: string
  google_maps_url: string
  show_contact_info: boolean
  show_social_icons: boolean
  show_store_location: boolean
  show_business_hours: boolean
  store_open: boolean
  open_time: string
  close_time: string
  temporary_closed_until: string
  business_hours: Record<string, { enabled: boolean; open: string; close: string }>
}
export type PhoneField = 'whatsapp_number' | 'contact_phone' | 'alt_phone'
export type ContactErrors = Partial<Record<PhoneField | 'business_email' | 'whatsapp_message' | 'store_address' | 'google_maps_url' | SocialKey, string>>
/** Saved numbers that are not Sri Lankan (e.g. entered as +44… in General Information). They are kept unless the owner replaces them. */
export type ForeignNumbers = Partial<Record<PhoneField, string>>

const nat = (d: string) => (d.length === 9 ? `${d.slice(0, 2)} ${d.slice(2, 5)} ${d.slice(5)}` : d)

export function formFromRow(r: ContactRow | null): { form: ContactForm; foreign: ForeignNumbers } {
  const foreign: ForeignNumbers = {}
  const phone = (k: PhoneField, stored: string | null): string => {
    if (!stored?.trim()) return ''
    const p = parseSlNumber(stored)
    if (p) return nat(p)
    foreign[k] = stored
    return ''
  }
  return {
    foreign,
    form: {
      whatsapp_enabled: r?.whatsapp_enabled ?? true,
      whatsapp_number: phone('whatsapp_number', r?.whatsapp_number ?? null),
      whatsapp_message: r?.whatsapp_message ?? '',
      contact_phone: phone('contact_phone', r?.contact_phone ?? null),
      alt_phone: phone('alt_phone', r?.alt_phone ?? null),
      business_email: r?.business_email ?? '',
      social: {
        facebook: { url: r?.facebook_url ?? '', enabled: r?.facebook_enabled ?? false },
        instagram: { url: r?.instagram_url ?? '', enabled: r?.instagram_enabled ?? false },
        tiktok: { url: r?.tiktok_url ?? '', enabled: r?.tiktok_enabled ?? false },
        youtube: { url: r?.youtube_url ?? '', enabled: r?.youtube_enabled ?? false },
      },
      store_address: r?.store_address ?? '',
      google_maps_url: r?.google_maps_url ?? '',
      show_contact_info: r?.show_contact_info ?? true,
      show_social_icons: r?.show_social_icons ?? true,
      show_store_location: r?.show_store_location ?? true,
      show_business_hours: r?.show_business_hours ?? true,
      store_open: r?.store_open ?? true,
      open_time: r?.open_time ?? '10:30',
      close_time: r?.close_time ?? '21:30',
      temporary_closed_until: r?.temporary_closed_until ?? '',
      business_hours: r?.business_hours ?? {
        Monday:{enabled:true,open:'10:30',close:'21:30'}, Tuesday:{enabled:true,open:'10:30',close:'21:30'},
        Wednesday:{enabled:true,open:'10:30',close:'21:30'}, Thursday:{enabled:true,open:'10:30',close:'21:30'},
        Friday:{enabled:true,open:'10:30',close:'21:30'}, Saturday:{enabled:true,open:'10:30',close:'21:30'},
        Sunday:{enabled:false,open:'10:30',close:'21:30'},
      },
    },
  }
}

export const digitsOf = (v: string) => { const d = v.replace(/\D/g, ''); return d.startsWith('0') ? d.slice(1) : d }

const PHONE_MSG = 'Enter a 9-digit Sri Lankan number, e.g. 77 123 4567.'

export function validateContactForm(f: ContactForm, foreign: ForeignNumbers): ContactErrors {
  const e: ContactErrors = {}
  const phone = (k: PhoneField, required: boolean, label: string) => {
    const raw = f[k].trim()
    if (!raw) { if (required && !foreign[k]) e[k] = `${label} is required.`; return }
    if (!isValidSlNational(digitsOf(raw))) e[k] = PHONE_MSG
  }
  phone('contact_phone', true, 'Primary phone number')
  phone('alt_phone', false, '')
  phone('whatsapp_number', f.whatsapp_enabled, 'WhatsApp number')
  if (!f.business_email.trim()) e.business_email = 'Business email is required.'
  else if (!EMAIL.test(f.business_email.trim())) e.business_email = 'Enter a valid email address.'
  if (f.whatsapp_message.length > MESSAGE_MAX) e.whatsapp_message = `Message must be ${MESSAGE_MAX} characters or fewer.`
  for (const k of SOCIAL_KEYS) {
    const { url, enabled } = f.social[k]
    if (url.trim()) { if (!normalizeSocialUrl(k, url)) e[k] = `Enter a valid ${SOCIAL_LABEL[k]} link (it must be a ${SOCIAL_LABEL[k]} address).` }
    else if (enabled) e[k] = `Enter the ${SOCIAL_LABEL[k]} link, or turn it off.`
  }
  if (f.google_maps_url.trim() && !normalizeMapsUrl(f.google_maps_url)) e.google_maps_url = 'Enter a valid Google Maps link (e.g. https://maps.app.goo.gl/…).'
  if (f.store_address.length > 300) e.store_address = 'Address must be 300 characters or fewer.'
  return e
}

/** Saves only the contact/social columns of the single store_settings row. Fails (never pretends) if the row is missing or RLS rejects the write. */
export async function saveContactSettings(f: ContactForm, foreign: ForeignNumbers): Promise<ContactRow> {
  const patch: Record<string, unknown> = {
    whatsapp_enabled: f.whatsapp_enabled,
    whatsapp_message: f.whatsapp_message.trim(),
    business_email: f.business_email.trim(),
    store_address: f.store_address.trim() || null,
    google_maps_url: f.google_maps_url.trim() ? normalizeMapsUrl(f.google_maps_url) : null,
    show_contact_info: f.show_contact_info,
    show_social_icons: f.show_social_icons,
    show_store_location: f.show_store_location,
    show_business_hours: f.show_business_hours,
    store_open: f.store_open,
    open_time: f.open_time,
    close_time: f.close_time,
    temporary_closed_until: f.temporary_closed_until || null,
    business_hours: f.business_hours,
  }
  const setPhone = (k: PhoneField, nullable: boolean) => {
    const raw = f[k].trim()
    if (raw) patch[k] = formatSlInternational(digitsOf(raw))
    else if (!foreign[k]) { if (nullable) patch[k] = null } // else: keep the saved non-Sri Lankan number untouched
  }
  setPhone('contact_phone', false)
  setPhone('alt_phone', true)
  setPhone('whatsapp_number', true)
  for (const k of SOCIAL_KEYS) {
    patch[`${k}_url`] = f.social[k].url.trim() ? normalizeSocialUrl(k, f.social[k].url) : null
    patch[`${k}_enabled`] = f.social[k].enabled
  }
  const { data, error } = await requireSupabase().from(STORE_SETTINGS_TABLE).update(patch).eq('id', STORE_SETTINGS_ID).select(CONTACT_COLUMNS)
  if (error) throw new Error(error.message)
  if (!data || data.length !== 1) throw new Error('The settings could not be saved. The store profile may not exist yet, or you may not have permission to change store settings.')
  return data[0] as unknown as ContactRow
}
