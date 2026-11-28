import { PRE_OWNED_PATH } from './routes'

export interface NavLinkItem {
  label: string
  to: string
}

export interface NavGroup {
  label: string
  items: NavLinkItem[]
}

/** Plain links shown in the navbar, in order. Paths match the routes in App.tsx. */
export const primaryLinks: NavLinkItem[] = [
  { label: 'Home', to: '/' },
  { label: 'iPhones', to: '/iphones' },
  { label: 'Mac', to: '/store/mac' },
  { label: 'iPad', to: '/store/ipad' },
  { label: 'Apple Watch', to: '/store/apple-watch' },
  { label: 'AirPods', to: '/store/airpods' },
  { label: 'Accessories', to: '/store/accessories' },
  { label: 'Pre-Owned', to: PRE_OWNED_PATH },
  { label: 'Contact Us', to: '/contact' },
]

/** Dropdown menus. None at the moment (Explore and Support were removed); the navbar renders nothing for an empty list. */
export const dropdownMenus: NavGroup[] = []

/** Navigation links that still need the "coming soon" placeholder page. */
export const navMenus: NavGroup[] = dropdownMenus
