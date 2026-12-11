import { useEffect, useState } from 'react'
import type { PointerEvent, ReactNode } from 'react'
import Sidebar from './Sidebar'
import Header from './Header'
import '../motion.css'

export default function AdminLayout({ children }: { children: ReactNode }) {
  const [navOpen, setNavOpen] = useState(false)

  useEffect(() => {
    if (!navOpen) return
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setNavOpen(false) }
    document.addEventListener('keydown', esc)
    return () => document.removeEventListener('keydown', esc)
  }, [navOpen])

  // Cursor spotlight: one delegated listener sets --mx/--my on the card under the pointer.
  const spotlight = (e: PointerEvent<HTMLDivElement>) => {
    const card = (e.target as HTMLElement).closest<HTMLElement>('.adm-card')
    if (!card) return
    const r = card.getBoundingClientRect()
    card.style.setProperty('--mx', `${e.clientX - r.left}px`)
    card.style.setProperty('--my', `${e.clientY - r.top}px`)
  }

  return (
    <div className={`adm-root${navOpen ? ' nav-open' : ''}`} onPointerMove={spotlight}>
      <Sidebar />
      <div className="adm-scrim" onClick={() => setNavOpen(false)} aria-hidden="true" />
      <div className="adm-main">
        <Header onOpenMenu={() => setNavOpen(true)} />
        <main className="adm-content">{children}</main>
      </div>
    </div>
  )
}
