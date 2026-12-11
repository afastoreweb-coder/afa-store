import { useLayoutEffect, useRef, useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { Boxes, ChevronDown, ChevronRight, ImageIcon, Laptop, LayoutGrid, Monitor, Users, Package, Settings, ShoppingBag, Store, Smartphone, BarChart3, Phone, Bell, ShieldCheck } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { EMBLEM_96 } from '../../components/Logo'
import { CATEGORY_PLURAL, CATEGORY_SLUG, PRODUCT_CATEGORIES, categoryFromSlug } from '../types/products'

interface NavItem { label: string; icon: LucideIcon; to?: string; /** Expands into the product category links. */ submenu?: boolean; /** Expands into the homepage sections. */ homepageMenu?: boolean; /** Expands into the store settings sections. */ settingsMenu?: boolean }
interface NavGroup { heading: string; items: NavItem[] }

/** Overview and Products have pages. Items without `to` render as disabled placeholders (no navigation). */
const NAV: NavGroup[] = [
  {
    heading: 'Main',
    items: [
      { label: 'Overview', icon: LayoutGrid, to: '/admin' },
      { label: 'Products', icon: Package, to: '/admin/products', submenu: true },
      { label: 'Pre-Owned Phones', icon: Smartphone, to: '/admin/pre-owned' },
      { label: 'Stock Management', icon: Boxes, to: '/admin/stock' },
      { label: 'Shop Sales Records', icon: ShoppingBag, to: '/admin/shop-sales' },
      { label: 'Monthly Sales', icon: BarChart3, to: '/admin/shop-sales?tab=summary' },
    ],
  },
  { heading: 'Website Control', items: [{ label: 'Homepage Management', icon: Monitor, to: '/admin/homepage', homepageMenu: true }] },
  { heading: 'Settings', items: [{ label: 'Store Settings', icon: Settings, to: '/admin/settings/general', settingsMenu: true }] },
]

/** Products entry with its category links (filters the Products page through ?category=). */
function ProductsNav({ item }: { item: NavItem }) {
  const { pathname, search } = useLocation()
  const onProducts = pathname.startsWith('/admin/products')
  // The category links stay open on the Pre-Owned and Stock Management pages too, as in the design.
  const expanded = onProducts || pathname.startsWith('/admin/pre-owned') || pathname.startsWith('/admin/stock')
  const active = categoryFromSlug(new URLSearchParams(search).get('category'))
  const Icon = item.icon
  return (
    <>
      <NavLink to={item.to ?? '/admin/products'} className={() => `adm-nav-item${onProducts ? ' is-active' : ''}`} aria-expanded={expanded}>
        <Icon size={20} aria-hidden="true" />
        <span>{item.label}</span>
        <ChevronDown size={16} className="adm-nav-chevron" aria-hidden="true" />
      </NavLink>
      {expanded && (
        <div className="adm-subnav">
          <NavLink to="/admin/products" end className={() => `adm-subnav-item${onProducts && !active ? ' is-active' : ''}`}><i aria-hidden="true" />All Products</NavLink>
          {PRODUCT_CATEGORIES.map((c) => (
            <NavLink key={c} to={`/admin/products?category=${CATEGORY_SLUG[c]}`} className={() => `adm-subnav-item${onProducts && active === c ? ' is-active' : ''}`}><i aria-hidden="true" />{CATEGORY_PLURAL[c]}</NavLink>
          ))}
        </div>
      )}
    </>
  )
}

/**
 * Homepage Management entry with its three sections: Hero Section, Laptop Display and Happy Customers
 * (the existing poster manager).
 */
const HOME_SECTIONS: { label: string; icon: LucideIcon; to?: string; end?: boolean }[] = [
  { label: 'Hero Section', icon: ImageIcon, to: '/admin/homepage/hero' },
  { label: 'Laptop Display', icon: Laptop, to: '/admin/homepage/laptop' },
  { label: 'Happy Customers', icon: Users, to: '/admin/homepage', end: true },
]

function HomepageNav({ item }: { item: NavItem }) {
  const { pathname } = useLocation()
  const onHome = pathname.startsWith('/admin/homepage')
  const onHero = pathname.startsWith('/admin/homepage/hero')
  const onLaptop = pathname.startsWith('/admin/homepage/laptop')
  const Icon = item.icon
  return (
    <>
      <NavLink to="/admin/homepage" className={() => `adm-nav-item${onHome ? ' is-active' : ''}`} aria-expanded={onHome}>
        <Icon size={20} aria-hidden="true" />
        <span>{item.label}</span>
        <ChevronDown size={16} className="adm-nav-chevron" aria-hidden="true" />
      </NavLink>
      {onHome && (
        <div className="adm-subnav is-home">
          {HOME_SECTIONS.map(({ label, icon: SubIcon, to, end }) => {
            if (!to) return (
              <button key={label} type="button" className="adm-subnav-item is-soon" aria-disabled="true" title="Coming soon" onClick={(e) => e.preventDefault()}>
                <SubIcon size={18} aria-hidden="true" />{label}
              </button>
            )
            const active = to === '/admin/homepage/hero' ? onHero : to === '/admin/homepage/laptop' ? onLaptop : onHome && !onHero && !onLaptop
            return <NavLink key={label} to={to} end={end} className={() => `adm-subnav-item${active ? ' is-active' : ''}`}><SubIcon size={18} aria-hidden="true" />{label}</NavLink>
          })}
        </div>
      )}
    </>
  )
}

/** Store Settings entry: General Information. Add the other sections here as they are built. */
function SettingsNav({ item }: { item: NavItem }) {
  const { pathname } = useLocation()
  const onSettings = pathname.startsWith('/admin/settings')
  const Icon = item.icon
  return (
    <>
      <NavLink to="/admin/settings/general" className={() => `adm-nav-item${onSettings ? ' is-active' : ''}`} aria-expanded={onSettings}>
        <Icon size={20} aria-hidden="true" />
        <span>{item.label}</span>
        <ChevronDown size={16} className="adm-nav-chevron" aria-hidden="true" />
      </NavLink>
      {onSettings && (
        <div className="adm-subnav is-home">
          <NavLink to="/admin/settings/general" className={() => `adm-subnav-item${pathname.startsWith('/admin/settings/general') ? ' is-active' : ''}`}><Store size={18} aria-hidden="true" />General Information</NavLink>
          <NavLink to="/admin/settings/contacts" className={() => `adm-subnav-item${pathname.startsWith('/admin/settings/contacts') ? ' is-active' : ''}`}><Phone size={18} aria-hidden="true" />Contacts, Availability &amp; Store Info</NavLink>
          <NavLink to="/admin/settings/notifications" className={() => `adm-subnav-item${pathname.startsWith('/admin/settings/notifications') ? ' is-active' : ''}`}><Bell size={18} aria-hidden="true" />Notifications</NavLink>
          <NavLink to="/admin/settings/security" className={() => `adm-subnav-item${pathname.startsWith('/admin/settings/security') ? ' is-active' : ''}`}><ShieldCheck size={18} aria-hidden="true" />Security &amp; Account</NavLink>
        </div>
      )}
    </>
  )
}

export default function Sidebar() {
  const location = useLocation()
  const navRef = useRef<HTMLElement>(null)
  const [pill, setPill] = useState<{ top: number; height: number } | null>(null)

  // Slide the gold indicator to the active menu item whenever the page (or window size) changes.
  useLayoutEffect(() => {
    const place = () => {
      const nav = navRef.current
      const active = nav?.querySelector<HTMLElement>('.adm-nav-item.is-active, .adm-subnav-item.is-active')
      if (!nav || !active) { setPill(null); return }
      const n = nav.getBoundingClientRect(), a = active.getBoundingClientRect()
      setPill({ top: a.top - n.top + 8, height: Math.max(a.height - 16, 12) })
    }
    place()
    const t = window.setTimeout(place, 60) // after sub-menus finish opening
    window.addEventListener('resize', place)
    return () => { window.clearTimeout(t); window.removeEventListener('resize', place) }
  }, [location.pathname, location.search])
  return (
    <aside className="adm-sidebar" aria-label="Admin sidebar">
      <div className="adm-brand">
        <img src={EMBLEM_96} width={48} height={45} alt="" draggable={false} />
        <div>
          <div className="adm-brand-name">AFA STORE</div>
          <div className="adm-brand-sub">Store Management</div>
        </div>
      </div>

      <nav ref={navRef} aria-label="Admin navigation" className="adm-nav">
        <span className={`adm-nav-pill${pill ? ' is-on' : ''}`} style={pill ? { transform: `translateY(${pill.top}px)`, height: pill.height } : undefined} aria-hidden="true" />
        {NAV.map((group) => (
          <div key={group.heading} className="adm-nav-group">
            <div className="adm-nav-heading">{group.heading}</div>
            {group.items.map((item) => {
              const { label, icon: Icon, to } = item
              if (item.submenu) return <ProductsNav key={label} item={item} />
              if (item.homepageMenu) return <HomepageNav key={label} item={item} />
              if (item.settingsMenu) return <SettingsNav key={label} item={item} />
              return to ? (
                <NavLink key={label} to={to} end className={({ isActive }) => {
                  const salesTab = new URLSearchParams(location.search).get('tab')
                  const active = label === 'Shop Sales Records' ? isActive && salesTab !== 'summary'
                    : label === 'Monthly Sales' ? isActive && salesTab === 'summary' : isActive
                  return `adm-nav-item${active ? ' is-active' : ''}`
                }}>
                  <Icon size={20} aria-hidden="true" />
                  <span>{label}</span>
                  <ChevronRight size={16} className="adm-nav-chevron" aria-hidden="true" />
                </NavLink>
              ) : (
                <button key={label} type="button" className="adm-nav-item is-soon" aria-disabled="true" title="Coming soon" onClick={(e) => e.preventDefault()}>
                  <Icon size={20} aria-hidden="true" />
                  <span>{label}</span>
                </button>
              )
            })}
          </div>
        ))}
      </nav>

      <div className="adm-sidebar-foot" aria-hidden="true">
        <svg width="34" height="40" viewBox="0 0 24 28" fill="#d9d9dc"><path d="M17.3 14.9c0-2.600 2.100-3.800 2.200-3.900-1.200-1.800-3.100-2-3.700-2-1.600-.2-3.100.9-3.900.9-.8 0-2-.9-3.400-.9-1.700 0-3.300 1-4.200 2.600-1.800 3.100-.5 7.700 1.300 10.200.9 1.200 1.900 2.600 3.200 2.600 1.300-.1 1.800-.8 3.300-.8s2 .8 3.400.8 2.300-1.200 3.100-2.500c1-1.400 1.400-2.800 1.400-2.900-.1 0-2.700-1-2.700-4.100zM14.800 7.300c.7-.9 1.200-2 1-3.200-1 0-2.300.7-3 1.600-.7.800-1.200 2-1.100 3.100 1.200.1 2.400-.6 3.100-1.500z"/></svg>
        <div>Apple Store Management</div>
        <div>AFA STORE</div>
      </div>
    </aside>
  )
}
