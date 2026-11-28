import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import Sidebar from './Sidebar'
import Header from './Header'

export default function AdminLayout({ children }: { children: ReactNode }) {
  const [navOpen, setNavOpen] = useState(false)

  useEffect(() => {
    if (!navOpen) return
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setNavOpen(false) }
    document.addEventListener('keydown', esc)
    return () => document.removeEventListener('keydown', esc)
  }, [navOpen])

  return (
    <div className={`adm-root${navOpen ? ' nav-open' : ''}`}>
      <Sidebar />
      <div className="adm-scrim" onClick={() => setNavOpen(false)} aria-hidden="true" />
      <div className="adm-main">
        <Header onOpenMenu={() => setNavOpen(true)} />
        <main className="adm-content">{children}</main>
      </div>
    </div>
  )
}
