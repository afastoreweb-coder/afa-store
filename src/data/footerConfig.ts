/**
 * Footer content in one place.
 *
 * - Link lists only contain pages that already exist in App.tsx. When you build My Account, My Orders,
 *   Help Center, Privacy Policy, Terms or Cookies, add them here and they appear automatically.
 * - Contact details and social profile URLs are NOT invented. Put the real ones in your .env file
 *   (see .env.example). Anything left empty is simply not shown (contact) or shown as an unlinked icon (social).
 */

export interface FooterLink {
  label: string
  to: string
}

export interface FooterGroup {
  title: string
  links: FooterLink[]
}

export const footerGroups: FooterGroup[] = [
  {
    title: 'Shop',
    links: [
      { label: 'iPhones', to: '/iphones' },
      { label: 'iPad', to: '/store/ipad' },
      { label: 'Mac', to: '/store/mac' },
      { label: 'Apple Watch', to: '/store/apple-watch' },
      { label: 'AirPods', to: '/store/airpods' },
      { label: 'Accessories', to: '/store/accessories' },
      { label: 'All Products', to: '/store' },
    ],
  },
  {
    title: 'Company',
    links: [
      { label: 'About AFA iPhone Store', to: '/about' },
      { label: 'Product Comparison', to: '/compare' },
    ],
  },
  {
    title: 'Support',
    links: [
      { label: 'Contact Us', to: '/contact' },
      { label: 'FAQs', to: '/support/faq' },
      { label: 'Shipping & Returns', to: '/support/delivery-returns' },
      { label: 'Warranty', to: '/support/warranty' },
    ],
  },
]

/** Account links shown to visitors who are not signed in (signed-in visitors get Log Out instead). */
export const accountLinks: FooterLink[] = [
  { label: 'Log In', to: '/login' },
  { label: 'Sign Up', to: '/signup' },
]

/** Privacy Policy / Terms of Service / Cookies. Empty on purpose: no legal pages exist yet. */
export const legalLinks: FooterLink[] = []

const env = import.meta.env
const text = (v: unknown): string | undefined => (typeof v === 'string' && v.trim() ? v.trim() : undefined)
/** Only real web addresses are accepted, so a typo in .env can never produce a javascript: link. */
const webUrl = (v: unknown): string | undefined => {
  const t = text(v)
  return t && /^https?:\/\//i.test(t) ? t : undefined
}

export type SocialId = 'instagram' | 'facebook' | 'tiktok' | 'youtube'

export const socialLinks: { id: SocialId; label: string; url?: string }[] = [
  { id: 'instagram', label: 'Instagram', url: webUrl(env.VITE_SOCIAL_INSTAGRAM) },
  { id: 'facebook', label: 'Facebook', url: webUrl(env.VITE_SOCIAL_FACEBOOK) },
  { id: 'tiktok', label: 'TikTok', url: webUrl(env.VITE_SOCIAL_TIKTOK) },
  { id: 'youtube', label: 'YouTube', url: webUrl(env.VITE_SOCIAL_YOUTUBE) },
]

export const contactInfo = {
  location: text(env.VITE_CONTACT_LOCATION),
  email: text(env.VITE_CONTACT_EMAIL),
  phone: text(env.VITE_CONTACT_PHONE),
}
