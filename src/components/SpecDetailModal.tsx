import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ArrowLeft, X, Info, TriangleAlert, Check, Minus, ShoppingBag, BadgeCheck } from 'lucide-react'
import { SPEC_ICONS } from './specIcons'
import { SPECS_VERIFICATION_NOTE, type SpecCategory, type SpecRow, type SpecStatus } from '../data/iphoneSpecs'
import './SpecDetailModal.css'

interface Props {
  /** the selected category, or null when closed */
  category: SpecCategory | null
  /** product image shown on the left of every panel */
  phoneUrl: string
  /** `product_specs.verified` from Supabase. The disclaimer stays visible unless this is exactly true. */
  verified: boolean | null
  onClose: () => void
}

const STATUS: Record<SpecStatus, { text: string; Icon: typeof Check }> = {
  included: { text: 'Included', Icon: Check },
  'not-included': { text: 'Not included', Icon: Minus },
  'sold-separately': { text: 'Sold separately', Icon: ShoppingBag },
}

function Row({ row }: { row: SpecRow }) {
  return (
    <div className="sm-row">
      <dt className="sm-label">{row.label}</dt>
      <dd className="sm-value">
        {row.status && (
          <span className={`sm-pill sm-pill--${row.status}`}>
            {(() => { const I = STATUS[row.status].Icon; return <I size={14} strokeWidth={2.4} aria-hidden="true" /> })()}
            {STATUS[row.status].text}
          </span>
        )}
        {row.missing && <span className="sm-det sm-missing">Not available</span>}
        {row.value && <span className="sm-val">{row.value}</span>}
        {row.detail && <span className="sm-det"> {row.detail}</span>}
        {row.lines && (
          <ul className="sm-lines">
            {row.lines.map((l, i) => <li key={i}>{l}</li>)}
          </ul>
        )}
        {row.chips && (
          <ul className="sm-chips">
            {row.chips.map((c) => <li className="sm-chip" key={c}>{c}</li>)}
          </ul>
        )}
        {row.grid && (
          <ul className="sm-dims">
            {row.grid.map((g) => (
              <li key={g.label}><span className="sm-dim-label">{g.label}</span><span className="sm-dim-value">{g.value}</span></li>
            ))}
          </ul>
        )}
      </dd>
    </div>
  )
}

/**
 * One reusable detail panel for all 10 categories: only `category` changes the content.
 * Rendered in a portal so it is always centred in the viewport, above the page.
 */
export default function SpecDetailModal({ category, phoneUrl, verified, onClose }: Props) {
  const reduced = useReducedMotion() ?? false
  const titleId = useId()
  const subId = useId()
  const cardRef = useRef<HTMLDivElement>(null)
  const backRef = useRef<HTMLButtonElement>(null)
  const [imgFailed, setImgFailed] = useState(false)
  const open = category !== null

  // lock the page scroll while the panel is open (and keep the layout from jumping)
  useEffect(() => {
    if (!open) return
    const body = document.body
    const before = { overflow: body.style.overflow, paddingRight: body.style.paddingRight }
    const scrollbar = window.innerWidth - document.documentElement.clientWidth
    body.style.overflow = 'hidden'
    if (scrollbar > 0) body.style.paddingRight = `${scrollbar}px`
    return () => {
      body.style.overflow = before.overflow
      body.style.paddingRight = before.paddingRight
    }
  }, [open])

  // Escape closes, Tab stays inside the panel, focus starts on the Back button
  useEffect(() => {
    if (!open) return
    const raf = requestAnimationFrame(() => backRef.current?.focus())
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); onClose(); return }
      if (e.key !== 'Tab' || !cardRef.current) return
      const items = Array.from(cardRef.current.querySelectorAll<HTMLElement>('button, a[href], [tabindex="0"]'))
      if (!items.length) return
      const first = items[0], last = items[items.length - 1]
      const active = document.activeElement
      if (e.shiftKey && (active === first || !cardRef.current.contains(active))) { e.preventDefault(); last.focus() }
      else if (!e.shiftKey && (active === last || !cardRef.current.contains(active))) { e.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', onKey)
    return () => { cancelAnimationFrame(raf); document.removeEventListener('keydown', onKey) }
  }, [open, onClose])

  const Icon = category ? SPEC_ICONS[category.icon] : null
  const dur = reduced ? 0 : 0.35

  return createPortal(
    <AnimatePresence>
      {category && Icon && (
        <motion.div
          key="sm-backdrop"
          className="sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: dur }}
          onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}
        >
          <motion.div
            ref={cardRef}
            className={`sm-card sm-a-${category.id}`}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            aria-describedby={subId}
            initial={reduced ? false : { opacity: 0, scale: 0.9, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: dur, ease: [0.22, 0.8, 0.2, 1] }}
          >
            {/* light effects: the same flowing titanium edge + glass sweep for every category; the accent layers
                are switched on per category by the sm-a-<id> class (see SpecDetailModal.css) */}
            <div className="sm-fx" aria-hidden="true">
              <span className="sm-flow" />
              <span className="sm-ringglow" />
              <span className="sm-ring" />
              <span className="sm-ring2" />
              <span className="sm-ring3" />
              <span className="sm-glass" />
              <span className="sm-shine" />
            </div>

            <div className="sm-bar">
              <button ref={backRef} type="button" className="sm-back" onClick={onClose}>
                <ArrowLeft size={18} aria-hidden="true" /> Back
              </button>
              <button type="button" className="sm-close" onClick={onClose} aria-label="Close details">
                <X size={20} aria-hidden="true" />
              </button>
            </div>

            <div className="sm-body">
              <div className="sm-visual">
                <span className="sm-refl" aria-hidden="true" />
                <span className="sm-edge sm-edge--l" aria-hidden="true" />
                <span className="sm-edge sm-edge--r" aria-hidden="true" />
                {!imgFailed && (
                  <img
                    className="sm-phone"
                    src={phoneUrl}
                    alt="iPhone 18 Pro Max in burgundy, front and back"
                    decoding="async"
                    onError={() => setImgFailed(true)}
                  />
                )}
              </div>

              <div className="sm-detail">
                <div className="sm-head">
                  <span className="sm-wave" aria-hidden="true"><i /><i /><i /></span>
                  <span className="sm-icon"><Icon size={30} strokeWidth={1.6} aria-hidden="true" /></span>
                  <div>
                    <h3 id={titleId} className="sm-title">{category.title}</h3>
                    <p id={subId} className="sm-sub">{category.subtitle}</p>
                  </div>
                  <span className="sm-spark" aria-hidden="true" />
                </div>

                <div className="sm-scroll" tabIndex={0} role="region" aria-label={`${category.title} specifications`}>
                  <div className="sm-rowswrap">
                    <span className="sm-scan" aria-hidden="true" />
                    <dl className="sm-rows">
                      {category.rows.map((r, i) => <Row key={`${r.label}-${i}`} row={r} />)}
                    </dl>
                  </div>
                  {category.notes.map((n) => (
                    <div key={n.text} className={`sm-note sm-note--${n.tone}`} role={n.tone === 'warning' ? 'note' : undefined}>
                      {n.tone === 'warning'
                        ? <TriangleAlert size={22} aria-hidden="true" />
                        : <Info size={22} aria-hidden="true" />}
                      <p>{n.text}</p>
                    </div>
                  ))}
                  {verified !== true && (
                    <p className="sm-verify"><BadgeCheck size={15} aria-hidden="true" />{SPECS_VERIFICATION_NOTE}</p>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
