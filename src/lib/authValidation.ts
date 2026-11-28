/** Pure validation helpers for the auth forms (no React, no Firebase). */

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export function validateEmail(value: string): string {
  const v = value.trim()
  if (!v) return 'Enter your email address.'
  if (v.length > 254 || !EMAIL_RE.test(v)) return 'Enter a valid email address.'
  return ''
}

export interface PasswordRule {
  id: string
  label: string
  test: (pw: string) => boolean
}

export const PASSWORD_RULES: PasswordRule[] = [
  { id: 'len', label: 'At least 8 characters', test: (p) => p.length >= 8 },
  { id: 'num', label: 'Include a number', test: (p) => /\d/.test(p) },
  { id: 'upper', label: 'Include an uppercase letter', test: (p) => /[A-Z]/.test(p) },
  { id: 'special', label: 'Include a special character (e.g. ! @ # $ %)', test: (p) => /[^A-Za-z0-9\s]/.test(p) },
]

export function validateNewPassword(value: string): string {
  if (!value) return 'Create a password.'
  return PASSWORD_RULES.every((r) => r.test(value)) ? '' : 'Your password does not meet all the requirements.'
}

export function validateName(value: string, label: string): string {
  const v = value.trim()
  if (!v) return `Enter your ${label}.`
  if (v.length > 60) return `${label[0].toUpperCase()}${label.slice(1)} is too long.`
  return ''
}

export interface Country {
  iso: string
  name: string
  dial: string
  flag: string
}

export const DEFAULT_COUNTRY_ISO = 'LK'

/** A short, practical list. Sri Lanka first (the default). */
export const COUNTRIES: Country[] = [
  { iso: 'LK', name: 'Sri Lanka', dial: '94', flag: '🇱🇰' },
  { iso: 'IN', name: 'India', dial: '91', flag: '🇮🇳' },
  { iso: 'MV', name: 'Maldives', dial: '960', flag: '🇲🇻' },
  { iso: 'PK', name: 'Pakistan', dial: '92', flag: '🇵🇰' },
  { iso: 'BD', name: 'Bangladesh', dial: '880', flag: '🇧🇩' },
  { iso: 'NP', name: 'Nepal', dial: '977', flag: '🇳🇵' },
  { iso: 'AE', name: 'United Arab Emirates', dial: '971', flag: '🇦🇪' },
  { iso: 'SA', name: 'Saudi Arabia', dial: '966', flag: '🇸🇦' },
  { iso: 'QA', name: 'Qatar', dial: '974', flag: '🇶🇦' },
  { iso: 'KW', name: 'Kuwait', dial: '965', flag: '🇰🇼' },
  { iso: 'SG', name: 'Singapore', dial: '65', flag: '🇸🇬' },
  { iso: 'MY', name: 'Malaysia', dial: '60', flag: '🇲🇾' },
  { iso: 'AU', name: 'Australia', dial: '61', flag: '🇦🇺' },
  { iso: 'NZ', name: 'New Zealand', dial: '64', flag: '🇳🇿' },
  { iso: 'GB', name: 'United Kingdom', dial: '44', flag: '🇬🇧' },
  { iso: 'US', name: 'United States', dial: '1', flag: '🇺🇸' },
  { iso: 'CA', name: 'Canada', dial: '1', flag: '🇨🇦' },
  { iso: 'DE', name: 'Germany', dial: '49', flag: '🇩🇪' },
  { iso: 'FR', name: 'France', dial: '33', flag: '🇫🇷' },
  { iso: 'IT', name: 'Italy', dial: '39', flag: '🇮🇹' },
  { iso: 'JP', name: 'Japan', dial: '81', flag: '🇯🇵' },
]

export function findCountry(iso: string): Country {
  return COUNTRIES.find((c) => c.iso === iso) ?? COUNTRIES[0]
}

/** Digits of the national number: separators removed and a single trunk "0" dropped. Returns null if anything else is in there. */
function nationalDigits(raw: string): string | null {
  const v = raw.trim()
  if (!/^[\d\s\-()]+$/.test(v)) return null
  const digits = v.replace(/\D/g, '')
  return digits.startsWith('0') ? digits.slice(1) : digits
}

export function validatePhone(raw: string, country: Country): string {
  if (!raw.trim()) return 'Enter your phone number.'
  const n = nationalDigits(raw)
  if (n === null) return 'Use digits only (spaces and dashes are fine).'
  if (country.iso === 'LK') return /^[1-9]\d{8}$/.test(n) ? '' : 'Enter a valid Sri Lankan number, e.g. 77 123 4567.'
  return n.length >= 6 && n.length + country.dial.length <= 15 ? '' : 'Enter a valid phone number.'
}

/** International format, e.g. "+94771234567". Call only after validatePhone passed. */
export function toInternationalPhone(raw: string, country: Country): string {
  return `+${country.dial}${nationalDigits(raw) ?? ''}`
}
