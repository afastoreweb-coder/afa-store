import { useEffect, useRef, useState } from 'react'
import { Bell, Calendar, ChevronDown, Menu } from 'lucide-react'
import { useLocation } from 'react-router-dom'
import { EMBLEM_96 } from '../../components/Logo'
import { useNotificationCount } from '../lib/notificationCount'
import '../stock.css'
import NotificationPanel from './NotificationPanel'

interface Props { onOpenMenu: () => void }

const stamp = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', second: '2-digit' })

/** Live current date and time from the viewer's device clock. */
function useNow() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(id)
  }, [])
  return now
}

export default function Header({ onOpenMenu }: Props) {
  const now = useNow()
  const location = useLocation()
  const isProducts = location.pathname.includes('/products')
  const isPreOwned = location.pathname.includes('/pre-owned')
  const isStock = location.pathname.includes('/stock')
  const isShopSales = location.pathname.includes('/shop-sales')
  const isMonthlySales = isShopSales && new URLSearchParams(location.search).get('tab') === 'summary'
  const isSettings = location.pathname.startsWith('/admin/settings')
  const isHomepage = location.pathname.startsWith('/admin/homepage')
  const isHero = location.pathname.startsWith('/admin/homepage/hero')
  const isLaptop = location.pathname.startsWith('/admin/homepage/laptop')
  const alertTotal = useNotificationCount()
  const [profileOpen, setProfileOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const notificationRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!profileOpen && !notificationsOpen) return
    const close = (e: MouseEvent) => {
      const target = e.target as Node
      if (profileOpen && !ref.current?.contains(target)) setProfileOpen(false)
      if (notificationsOpen && !notificationRef.current?.contains(target)) setNotificationsOpen(false)
    }
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setProfileOpen(false)
        setNotificationsOpen(false)
      }
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc) }
  }, [profileOpen, notificationsOpen])

  return (
    <header className="adm-header">
      <button type="button" className="adm-menu-btn" aria-label="Open navigation menu" onClick={onOpenMenu}>
        <Menu size={22} aria-hidden="true" />
      </button>
      <div className="adm-header-title">
        <h1>{isSettings ? 'Store Settings' : isHomepage ? 'Homepage Management' : isShopSales ? (isMonthlySales ? 'Monthly Sales' : 'Shop Sales Records') : isStock ? 'Stock Management' : isPreOwned ? 'Pre-Owned Phones' : isProducts ? 'Products' : 'Dashboard Overview'}{isPreOwned && <span className="adm-header-badge">Used &amp; Certified</span>}{isStock && <span className="adm-header-badge">Inventory &amp; Stock Control</span>}{isShopSales && <span className="adm-header-badge">Physical Store Sales</span>}</h1>
        <p>{isSettings ? 'Configure your store information, operations and preferences.' : isHero ? 'Replace the five phone images shown in the homepage hero.' : isLaptop ? 'Manage the promotional posters shown on the homepage laptop display.' : isHomepage ? 'Manage homepage customer posters and featured content.' : isShopSales ? 'Record and review in-store sales, revenue and product movement.' : isStock ? 'Monitor and manage stock for brand-new and pre-owned products.' : isPreOwned ? 'Manage pre-owned iPhones, their condition, battery health, and availability.' : isProducts ? 'Manage all store products, categories, pricing and stock.' : 'Monitor your stock, sales and store performance.'}</p>
      </div>
      <div className="adm-header-actions">
        <div className="adm-pill adm-date" role="timer" aria-label="Current date and time" style={{ cursor: 'default', fontVariantNumeric: 'tabular-nums' }}>
          <Calendar size={20} aria-hidden="true" />
          <span>{stamp.format(now)}</span>
        </div>
        <div className="adm-notification-wrap" ref={notificationRef}>
          <button type="button" className="adm-round-btn" aria-label={alertTotal > 0 ? `Notifications: ${alertTotal} unread` : 'Notifications'}
            aria-expanded={notificationsOpen} aria-haspopup="dialog"
            title={alertTotal > 0 ? `${alertTotal} unread notifications` : 'Notifications'}
            onClick={() => { setNotificationsOpen((open) => !open); setProfileOpen(false) }}>
            <Bell size={20} aria-hidden="true" />
            {alertTotal > 0 && <span className="adm-notif-count" aria-hidden="true">{alertTotal > 99 ? '99+' : alertTotal}</span>}
          </button>
          {notificationsOpen && <NotificationPanel onClose={() => setNotificationsOpen(false)} />}
        </div>
        <div className="adm-profile-wrap" ref={ref}>
          <button type="button" className="adm-pill adm-profile" aria-haspopup="menu" aria-expanded={profileOpen} onClick={() => setProfileOpen((v) => !v)}>
            <span className="adm-avatar"><img src={EMBLEM_96} alt="" width={28} height={26} /></span>
            <span className="adm-profile-text"><strong>AFA Store</strong><small>Owner</small></span>
            <ChevronDown size={18} aria-hidden="true" />
          </button>
          {profileOpen && (
            <div className="adm-menu" role="menu">
              <button type="button" role="menuitem" disabled>Account (coming soon)</button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
