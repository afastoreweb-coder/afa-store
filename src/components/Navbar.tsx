import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ChevronDown, Heart, LogOut, Menu, Search, User, X } from 'lucide-react'
import Logo from './Logo'
import { useAuth } from '../context/AuthContext'
import { dropdownMenus, primaryLinks } from '../data/navMenus'
import { IPHONE_18_PRO_MAX_PATH, IPHONE_FOLD_PATH } from '../data/routes'

const isCurrent = (pathname: string, to: string) =>
  to === '/' ? pathname === '/' : pathname === to || pathname.startsWith(`${to}/`)

export default function Navbar() {
  const [open, setOpen] = useState(false) // mobile slide-out menu
  const [menu, setMenu] = useState<string | null>(null) // desktop dropdown
  const [section, setSection] = useState<string | null>(null) // mobile accordion group
  const [scrolled, setScrolled] = useState(false) // navbar pill deepens after scrolling
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 24)
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])
  const { user, signOut } = useAuth()
  const { pathname } = useLocation()
  const navRef = useRef<HTMLElement>(null)
  const burgerRef = useRef<HTMLButtonElement>(null)
  // Only the iPhone 18 Pro Max and iPhone Fold video pages get the clean transparent navbar (styled in IPhone18ProMax.css).
  const cleanPath = pathname.toLowerCase().replace(/\/+$/, '')
  const cinematic = cleanPath === IPHONE_18_PRO_MAX_PATH || cleanPath === IPHONE_FOLD_PATH

  useEffect(() => {
    setOpen(false)
    setMenu(null)
    // The group that holds the current page starts expanded the next time the menu opens.
    setSection(dropdownMenus.find((g) => g.items.some((i) => isCurrent(pathname, i.to)))?.label ?? null)
  }, [pathname])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenu(null)
        setOpen((wasOpen) => {
          if (wasOpen) burgerRef.current?.focus()
          return false
        })
      }
    }
    const onDown = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) setMenu(null)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onDown)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onDown)
    }
  }, [])

  // Lock page scroll behind the slide-out menu.
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [open])

  return (
    <header className={`navbar${cinematic ? ' navbar--cinematic' : ''}${scrolled ? ' is-scrolled' : ''}`}>
      <Logo />

      <nav ref={navRef} aria-label="Primary" className="nav-links">
        {primaryLinks.map((item) => {
          const active = isCurrent(pathname, item.to)
          return (
            <Link
              key={item.to}
              to={item.to}
              className={`nav-link${active ? ' active' : ''}`}
              aria-current={active ? 'page' : undefined}
            >
              {item.label}
            </Link>
          )
        })}

        {dropdownMenus.map((group) => {
          const isOpen = menu === group.label
          const isActive = group.items.some((i) => isCurrent(pathname, i.to))
          return (
            <div
              key={group.label}
              className={`nav-item${isOpen ? ' open' : ''}`}
              onMouseEnter={() => setMenu(group.label)}
              onMouseLeave={() => setMenu(null)}
              onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setMenu(null)
              }}
            >
              <button
                type="button"
                className={`nav-trigger${isActive ? ' active' : ''}`}
                aria-haspopup="true"
                aria-expanded={isOpen}
                onClick={() => setMenu(isOpen ? null : group.label)}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault()
                    setMenu(group.label)
                  }
                }}
              >
                {group.label}
                <ChevronDown size={15} aria-hidden="true" />
              </button>
              <div className="nav-menu" aria-label={group.label}>
                {group.items.map((item) => (
                  <Link key={item.to} to={item.to} className="nav-menu-link">
                    {item.label}
                  </Link>
                ))}
              </div>
            </div>
          )
        })}
      </nav>

      <div className="nav-right">
        <Link to="/iphones" className="icon-btn hide-xs" aria-label="Search products">
          <Search size={20} />
        </Link>
        <Link to="/wishlist" className="icon-btn hide-xs" aria-label="Wishlist">
          <Heart size={20} />
        </Link>
        {user ? (
          <button type="button" className="icon-btn" aria-label="Log out" title="Log out" onClick={signOut}>
            <LogOut size={20} />
          </button>
        ) : (
          <Link to="/login" className="icon-btn" aria-label="Account: log in or sign up" title="Account">
            <User size={20} />
          </Link>
        )}
        <button
          ref={burgerRef}
          type="button"
          className="icon-btn mobile-only"
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open}
          aria-controls="mobile-menu"
          onClick={() => setOpen((o) => !o)}
        >
          {open ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>

      <div className={`mobile-backdrop${open ? ' is-open' : ''}`} onClick={() => setOpen(false)} aria-hidden="true" />
      <aside id="mobile-menu" className={`mobile-menu${open ? ' is-open' : ''}`} aria-label="Menu" aria-hidden={!open}>
        <div className="mobile-group">
          {primaryLinks.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className={isCurrent(pathname, item.to) ? 'active' : undefined}
              aria-current={isCurrent(pathname, item.to) ? 'page' : undefined}
              tabIndex={open ? 0 : -1}
            >
              {item.label}
            </Link>
          ))}
        </div>
        {dropdownMenus.map((group) => {
          const expanded = section === group.label
          const groupActive = group.items.some((i) => isCurrent(pathname, i.to))
          const panelId = `mobile-sub-${group.label.replace(/\s+/g, '-').toLowerCase()}`
          return (
            <div key={group.label} className={`mobile-group mobile-accordion${expanded ? ' is-open' : ''}`}>
              <button
                type="button"
                className={`mobile-accordion-toggle${groupActive ? ' active' : ''}`}
                aria-expanded={expanded}
                aria-controls={panelId}
                tabIndex={open ? 0 : -1}
                onClick={() => setSection(expanded ? null : group.label)}
              >
                {group.label}
                <ChevronDown size={18} aria-hidden="true" />
              </button>
              <div id={panelId} className="mobile-accordion-panel" hidden={!expanded}>
                {group.items.map((item) => (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={isCurrent(pathname, item.to) ? 'active' : undefined}
                    aria-current={isCurrent(pathname, item.to) ? 'page' : undefined}
                    tabIndex={open && expanded ? 0 : -1}
                  >
                    {item.label}
                  </Link>
                ))}
              </div>
            </div>
          )
        })}
        <div className="mobile-group">
          <Link to="/wishlist" tabIndex={open ? 0 : -1}>
            Wishlist
          </Link>
          {user ? (
            <button type="button" onClick={signOut} tabIndex={open ? 0 : -1}>
              Log Out
            </button>
          ) : (
            <>
              <Link to="/login" tabIndex={open ? 0 : -1}>
                Log In
              </Link>
              <Link to="/signup" tabIndex={open ? 0 : -1}>
                Sign Up
              </Link>
            </>
          )}
        </div>
      </aside>
    </header>
  )
}
