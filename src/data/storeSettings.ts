import { requireSupabase } from '../lib/supabase'
import { HERO_BUCKET } from './heroPhoneImages'

/**
 * Store profile (single record). Read by the admin General Information page and available to the public storefront.
 * The logo file lives in the EXISTING site-images bucket (HERO_BUCKET) under `branding/`; only its storage path is saved
 * in the table (see supabase/migrations/202611170003_store_settings.sql). No new bucket is created.
 */
export const STORE_SETTINGS_TABLE = 'store_settings'
export const STORE_SETTINGS_ID = 1
export const STORE_LOGO_BUCKET = HERO_BUCKET
export const STORE_SETTINGS_COLUMNS = 'id, store_name, business_email, contact_phone, whatsapp_number, store_address, logo_path, created_at, updated_at'

export interface StoreSettingsRow {
  id: number
  store_name: string
  business_email: string
  contact_phone: string
  whatsapp_number: string | null
  store_address: string | null
  logo_path: string | null
  created_at: string
  updated_at: string
}
/** `logo_url` is the public URL of the saved logo, or null when no custom logo is saved. */
export interface StoreSettings extends StoreSettingsRow { logo_url: string | null }

export function storeLogoUrl(path: string): string {
  return requireSupabase().storage.from(STORE_LOGO_BUCKET).getPublicUrl(path).data.publicUrl
}

export const withLogoUrl = (r: StoreSettingsRow): StoreSettings => ({ ...r, logo_url: r.logo_path ? storeLogoUrl(r.logo_path) : null })

/** Returns the saved store profile, or null if none has been saved yet. Throws if the database cannot be reached. */
export async function fetchStoreSettings(): Promise<StoreSettings | null> {
  const { data, error } = await requireSupabase().from(STORE_SETTINGS_TABLE).select(STORE_SETTINGS_COLUMNS).eq('id', STORE_SETTINGS_ID).maybeSingle()
  if (error) throw new Error(error.message)
  return data ? withLogoUrl(data as StoreSettingsRow) : null
}
