import { requireSupabase } from '../../lib/supabase'
import { STORE_LOGO_BUCKET, STORE_SETTINGS_COLUMNS, STORE_SETTINGS_ID, STORE_SETTINGS_TABLE, withLogoUrl } from '../../data/storeSettings'
import type { StoreSettings, StoreSettingsRow } from '../../data/storeSettings'
import { releaseMedia } from './contentDeletion'

/**
 * Persistence for General Information. Authorisation is enforced by RLS and Storage policies
 * (supabase/migrations/202611170003_store_settings.sql); AdminGate is only a UI convenience. No service-role key is used.
 */
export const LOGO_MAX_BYTES = 5 * 1024 * 1024
export const LOGO_TYPES = ['image/png', 'image/jpeg', 'image/webp']
const EXT: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' }

export interface StoreFormValues { store_name: string; business_email: string; contact_phone: string; whatsapp_number: string; store_address: string }
export type StoreFormErrors = Partial<Record<keyof StoreFormValues, string>>
export interface LogoCheck { width: number; height: number; square: boolean }

export const EMPTY_FORM: StoreFormValues = { store_name: '', business_email: '', contact_phone: '', whatsapp_number: '', store_address: '' }

export const formFromSettings = (s: StoreSettings | null): StoreFormValues => s
  ? { store_name: s.store_name, business_email: s.business_email, contact_phone: s.contact_phone, whatsapp_number: s.whatsapp_number ?? '', store_address: s.store_address ?? '' }
  : EMPTY_FORM

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

/** International (+ and 8–15 digits) or Sri Lankan local (0 + 9 digits). Spaces, dashes, dots and brackets are allowed. */
export function isValidPhone(raw: string): boolean {
  const v = raw.trim()
  if (!/^[+\d][\d\s\-().]*$/.test(v)) return false
  const digits = v.replace(/\D/g, '')
  if (v.startsWith('+')) return digits.length >= 8 && digits.length <= 15
  if (v.startsWith('00')) return digits.length >= 10 && digits.length <= 17
  return digits.length === 10 && digits.startsWith('0')
}

const PHONE_MSG = 'Enter a valid number, e.g. +94 77 123 4567 or 077 123 4567.'

export function validateStoreForm(v: StoreFormValues): StoreFormErrors {
  const e: StoreFormErrors = {}
  if (!v.store_name.trim()) e.store_name = 'Store name is required.'
  else if (v.store_name.trim().length > 80) e.store_name = 'Store name must be 80 characters or fewer.'
  if (!v.business_email.trim()) e.business_email = 'Business email is required.'
  else if (!EMAIL.test(v.business_email.trim())) e.business_email = 'Enter a valid email address.'
  if (!v.contact_phone.trim()) e.contact_phone = 'Contact phone number is required.'
  else if (!isValidPhone(v.contact_phone)) e.contact_phone = PHONE_MSG
  if (v.whatsapp_number.trim() && !isValidPhone(v.whatsapp_number)) e.whatsapp_number = PHONE_MSG
  if (v.store_address.length > 300) e.store_address = 'Address must be 300 characters or fewer.'
  return e
}

/** PNG/JPG/JPEG/WebP, max 5 MB, readable, at least 128 × 128. Non-square images are allowed but flagged. */
export async function validateLogoFile(file: File): Promise<LogoCheck> {
  if (!LOGO_TYPES.includes(file.type)) throw new Error('Unsupported file type. Use a PNG, JPG or WebP image.')
  if (file.size === 0) throw new Error('This file is empty.')
  if (file.size > LOGO_MAX_BYTES) throw new Error(`Logo is too large (${(file.size / 1048576).toFixed(1)} MB). The maximum is ${LOGO_MAX_BYTES / 1048576} MB.`)
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image()
      i.onload = () => resolve(i)
      i.onerror = () => reject(new Error('This file could not be read as an image. It may be corrupted.'))
      i.src = url
    })
    const w = img.naturalWidth, h = img.naturalHeight
    if (Math.min(w, h) < 128) throw new Error(`Logo is too small (${w} × ${h}px). Use at least 128 × 128px (recommended 512 × 512).`)
    return { width: w, height: h, square: Math.abs(w - h) / Math.max(w, h) < 0.02 }
  } finally { URL.revokeObjectURL(url) }
}

async function uploadWithProgress(path: string, file: File, onProgress: (pct: number) => void): Promise<void> {
  const supabase = requireSupabase()
  const base = import.meta.env.VITE_SUPABASE_URL as string | undefined
  const anon = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
  const { data: sess } = await supabase.auth.getSession()
  const token = sess.session?.access_token
  if (!token) throw new Error('Your session has expired. Sign in again to continue.')
  if (!base || !anon) {
    const { error } = await supabase.storage.from(STORE_LOGO_BUCKET).upload(path, file, { contentType: file.type, upsert: false, cacheControl: '31536000' })
    if (error) throw new Error(error.message || 'Upload failed.')
    onProgress(100)
    return
  }
  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', `${base.replace(/\/$/, '')}/storage/v1/object/${STORE_LOGO_BUCKET}/${path.split('/').map(encodeURIComponent).join('/')}`)
    xhr.setRequestHeader('Authorization', `Bearer ${token}`)
    xhr.setRequestHeader('apikey', anon)
    xhr.setRequestHeader('Content-Type', file.type)
    xhr.setRequestHeader('cache-control', 'max-age=31536000')
    xhr.setRequestHeader('x-upsert', 'false')
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) onProgress(Math.min(99, Math.round((e.loaded / e.total) * 100))) }
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) { onProgress(100); resolve(); return }
      let msg = ''
      try { msg = JSON.parse(xhr.responseText)?.message ?? '' } catch { /* not json */ }
      reject(new Error(xhr.status === 401 || xhr.status === 403 ? 'You are not authorised to upload the store logo.' : msg || `Upload failed (HTTP ${xhr.status}).`))
    }
    xhr.onerror = () => reject(new Error('Network error while uploading. Check your connection and try again.'))
    xhr.onabort = () => reject(new Error('Upload cancelled.'))
    xhr.send(file)
  })
}

const removeFile = async (path: string) => { try { await requireSupabase().storage.from(STORE_LOGO_BUCKET).remove([path]) } catch { /* best effort */ } }

/**
 * Saves the store profile (insert on first save, update afterwards, always the single row id = 1).
 * Order: upload new logo -> save row -> delete the previous logo file. If the row save fails, the new upload is removed and the
 * previous logo is kept. Nothing is uploaded until this is called (i.e. until the owner clicks Save Changes).
 */
export async function saveStoreSettings(input: { values: StoreFormValues; logoFile: File | null; removeLogo: boolean; currentLogoPath: string | null }, onProgress: (pct: number) => void): Promise<StoreSettings> {
  const { values, logoFile, removeLogo, currentLogoPath } = input
  let uploaded: string | null = null
  let logo_path = currentLogoPath
  if (logoFile) {
    uploaded = `branding/logo-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${EXT[logoFile.type]}`
    await uploadWithProgress(uploaded, logoFile, onProgress)
    logo_path = uploaded
  } else if (removeLogo) logo_path = null

  const { data, error } = await requireSupabase().from(STORE_SETTINGS_TABLE).upsert({
    id: STORE_SETTINGS_ID,
    store_name: values.store_name.trim(),
    business_email: values.business_email.trim(),
    contact_phone: values.contact_phone.trim(),
    whatsapp_number: values.whatsapp_number.trim() || null,
    store_address: values.store_address.trim() || null,
    logo_path,
  }, { onConflict: 'id' }).select(STORE_SETTINGS_COLUMNS).single()

  if (error || !data) {
    if (uploaded) await removeFile(uploaded)
    throw new Error((error?.message || 'The settings could not be saved. You may not have permission to change store settings.') + (currentLogoPath ? ' Your previous settings and logo were kept.' : ''))
  }
  if (currentLogoPath && currentLogoPath !== logo_path) await releaseMedia([{ value: currentLogoPath, bucket: STORE_LOGO_BUCKET }])
  return withLogoUrl(data as StoreSettingsRow)
}
