/**
 * Footer content in one place.
 *
 * Every link points to a page that exists in App.tsx. Pages that are not built yet (FAQs, Warranty,
 * Delivery, Returns) send the visitor to the Contact Us page instead of a broken URL; the ?subject= value preselects
 * the matching topic in the contact form. When one of those pages is built, change its `to` here.
 * Contact details and social profiles live in contactDetails.ts.
 */
import { BUSINESS, SOCIAL_LINKS } from './contactDetails'
import { PRE_OWNED_PATH } from './routes'

export type { SocialId } from './contactDetails'

export interface FooterLink {
  label: string
  to: string
}

export interface FooterGroup {
  /** Used for element ids and class names. */
  id: string
  title: string
  links: FooterLink[]
}

export const footerGroups: FooterGroup[] = [
  {
    id: 'quick',
    title: 'Quick Links',
    links: [
      { label: 'Home', to: '/' },
      { label: 'About Us', to: '/about' },
      { label: 'Contact Us', to: '/contact' },
      { label: 'FAQs', to: '/contact' },
    ],
  },
  {
    id: 'shop',
    title: 'Shop',
    links: [
      { label: 'iPhones', to: '/iphones' },
      { label: 'Mac', to: '/store/mac' },
      { label: 'iPad', to: '/store/ipad' },
      { label: 'Apple Watch', to: '/store/apple-watch' },
      { label: 'AirPods', to: '/store/airpods' },
      { label: 'Accessories', to: '/store/accessories' },
      { label: 'Pre-Owned iPhones', to: PRE_OWNED_PATH },
    ],
  },
  {
    id: 'support',
    title: 'Customer Support',
    links: [
      { label: 'Contact Us', to: '/contact' },
      { label: 'Warranty Information', to: '/contact?subject=warranty' },
      { label: 'Delivery Information', to: '/contact?subject=order' },
      { label: 'Returns & Support', to: '/contact?subject=warranty' },
    ],
  },
]

/** Privacy Policy and Terms & Conditions already have routes (placeholder pages until the legal text is written). */
export const legalLinks: FooterLink[] = [
  { label: 'Privacy Policy', to: '/privacy' },
  { label: 'Terms & Conditions', to: '/terms' },
]

export const socialLinks = SOCIAL_LINKS

export const contactInfo = {
  location: `${BUSINESS.address}.`,
  email: BUSINESS.email,
  phone: BUSINESS.phoneDisplay,
  phoneTel: BUSINESS.phoneTel,
  mapsUrl: BUSINESS.mapsUrl,
}
