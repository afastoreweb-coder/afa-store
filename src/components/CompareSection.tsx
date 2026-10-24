import { useCallback, useEffect, useId, useMemo, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion, type Variants } from 'framer-motion'
import { ChevronDown, ImageOff, Plus, Smartphone, X } from 'lucide-react'
import { SPECS_VERIFICATION_NOTE } from '../data/iphoneSpecs'
import {
  BASE_PRODUCT_ID, detailPathFor, fetchCatalog, fetchProductOptions, formatLkr, isPickable, resolveSelection,
  type Choice, type CompareProduct, type ProductOptions,
} from '../lib/compareData'
import { buildCompareModel, type CompareCell } from '../lib/compareSpecs'
import { getProductSpecs, type ProductSpecsRecord } from '../lib/productSpecs'
import { SPEC_ICONS } from './specIcons'
import { textIn } from '../lib/textMotion'
import MaskLine from './MaskLine'
import './CompareSection.css'

const MAX_PRODUCTS = 3

// Header card entrance (same fade + rise as before); its text children use the shared blur-in variant.
const CMP_HEAD: Variants = {
  hidden: { opacity: 0, y: 22 },
  show: { opacity: 1, y: 0, transition: { duration: 0.7 } },
}

type Part<T> = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; data: T }
interface Detail { options: Part<ProductOptions>; specs: Part<ProductSpecsRecord | null> }
type Catalog = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; products: CompareProduct[] }

const errText = (e: unknown, fallback: string) => (e instanceof Error && e.message ? e.message : fallback)

/* ---------- small pieces ---------- */

function Thumb({ src, alt, className }: { src: string | null; alt: string; className?: string }) {
  const [failed, setFailed] = useState<string | null>(null)
  if (!src || failed === src) {
    return <span className={`cmp-noimg ${className ?? ''}`} role="img" aria-label={`${alt} (no image available)`}><ImageOff size={22} strokeWidth={1.5} aria-hidden="true" /></span>
  }
  return <img className={className} src={src} alt={alt} loading="lazy" decoding="async" onError={() => setFailed(src)} />
}

/**
 * Phone picture of the selected colour. The next image is preloaded and only shown once it has loaded, then it crossfades
 * in (~320 ms, slight scale). The current picture stays until then; a late answer for an old click is ignored.
 * If the new picture cannot load, the last good one stays and a short note appears.
 */
function ColorImage({ src, alt }: { src: string | null; alt: string }) {
  const reduced = useReducedMotion() ?? false
  const [layers, setLayers] = useState<{ base: string | null; top: string | null; n: number }>({ base: null, top: null, n: 0 })
  const [failed, setFailed] = useState(false)
  const latest = useRef<string | null>(null)

  useEffect(() => {
    latest.current = src
    setFailed(false)
    if (!src) return
    let cancelled = false
    const img = new Image()
    img.onload = () => {
      if (cancelled || latest.current !== src) return
      setLayers((l) => {
        const visible = l.top ?? l.base
        if (visible === src) return l
        if (!visible || reduced) return { base: src, top: null, n: l.n + 1 }
        return { base: visible, top: src, n: l.n + 1 }
      })
    }
    img.onerror = () => { if (!cancelled && latest.current === src) setFailed(true) }
    img.src = src
    return () => { cancelled = true }
  }, [src, reduced])

  const has = Boolean(layers.base || layers.top)
  return (
    <div className="cmp-img">
      {layers.base && <img className="cmp-img-l" src={layers.base} alt={layers.top ? '' : alt} decoding="async" />}
      {layers.top && <img key={layers.n} className="cmp-img-l cmp-img-in" src={layers.top} alt={alt} decoding="async" />}
      {!has && (failed || !src) && <span className="cmp-noimg" role="img" aria-label={`${alt} (no image available)`}><ImageOff size={22} strokeWidth={1.5} aria-hidden="true" /></span>}
      {has && failed && <p className="cmp-img-note" role="status">This colour&rsquo;s image could not be loaded. Showing the previous one.</p>}
    </div>
  )
}

function PhoneCard({ product, detail, choice, isBase, onChoice, onRemove, onRetry }: {
  product: CompareProduct
  detail: Detail | undefined
  choice: Choice
  isBase: boolean
  onChoice: (c: Choice) => void
  onRemove: () => void
  onRetry: () => void
}) {
  const uid = useId()
  const opts = detail?.options.status === 'ready' ? detail.options.data : null
  const sel = opts ? resolveSelection(opts, choice) : null
  const path = detailPathFor(product)
  const image = sel?.color?.imageUrl ?? product.imageUrl

  // warm the cache with every colour picture, so a swatch click shows its image straight away
  useEffect(() => {
    opts?.colors.forEach((c) => { if (c.imageUrl) { const i = new Image(); i.src = c.imageUrl } })
  }, [opts])

  return (
    <article className="cmp-card cmp-glass" aria-label={product.name}>
      <div className="cmp-card-top">
        {isBase ? <span className="cmp-badge">Base Model</span> : <span />}
        {!isBase && (
          <button type="button" className="cmp-remove" onClick={onRemove} aria-label={`Remove ${product.name} from comparison`}>
            <X size={16} strokeWidth={2} aria-hidden="true" />
          </button>
        )}
      </div>

      <ColorImage src={image} alt={sel?.color ? `${product.name} in ${sel.color.name}` : product.name} />
      <h3 className="cmp-name">{product.name}</h3>
      {product.description && <p className="cmp-desc">{product.description}</p>}

      {(!detail || detail.options.status === 'loading') && <p className="cmp-state" role="status"><span className="cmp-spin" aria-hidden="true" /> Loading options&hellip;</p>}
      {detail?.options.status === 'error' && (
        <div className="cmp-state cmp-state--err" role="alert">
          <span>Options could not be loaded. {detail.options.message}</span>
          <button type="button" className="cmp-link-btn" onClick={onRetry}>Try again</button>
        </div>
      )}

      {opts && sel && (
        <>
          <div className="cmp-opt">
            <p className="cmp-opt-label" id={`${uid}-c`}>Colour{sel.color ? <>: <strong>{sel.color.name}</strong></> : ''}</p>
            {opts.colors.length ? (
              <div className="cmp-swatches" role="group" aria-labelledby={`${uid}-c`}>
                {opts.colors.map((c) => (
                  <button
                    key={c.id} type="button"
                    className={`cmp-swatch${c.id === sel.color?.id ? ' is-on' : ''}${c.available === false ? ' is-off' : ''}`}
                    aria-pressed={c.id === sel.color?.id}
                    aria-label={`${c.name}${c.available === false ? ' (unavailable)' : ''}`}
                    title={c.name}
                    onClick={() => onChoice({ colorId: c.id, storage: sel.storage })}
                  >
                    <span style={c.hex ? { background: c.hex } : undefined} className={c.hex ? '' : 'cmp-swatch-none'} />
                  </button>
                ))}
              </div>
            ) : <p className="cmp-muted">Colours not listed</p>}
          </div>

          <div className="cmp-opt">
            <p className="cmp-opt-label" id={`${uid}-s`}>Storage</p>
            {sel.storageOptions.length ? (
              <div className="cmp-chips" role="group" aria-labelledby={`${uid}-s`}>
                {sel.storageOptions.map((s) => (
                  <button key={s} type="button" className={`cmp-chip${s === sel.storage ? ' is-on' : ''}`} aria-pressed={s === sel.storage}
                    onClick={() => onChoice({ ...choice, storage: s })}>{s}</button>
                ))}
              </div>
            ) : <p className="cmp-muted">{opts.variants.length ? 'Storage not listed' : 'No storage options listed'}</p>}
          </div>

          <div className="cmp-buy">
            <p className="cmp-price">{sel.variant?.price != null ? formatLkr(sel.variant.price) : <span className="cmp-muted">Price not available</span>}</p>
            <p className={`cmp-avail cmp-avail--${sel.availability}`}>
              {sel.availability === 'in' ? 'In stock' : sel.availability === 'out' ? 'Currently unavailable' : 'Availability not listed'}
            </p>
          </div>
        </>
      )}

      {path ? (
        <Link className="cmp-btn" to={path}>View Details</Link>
      ) : (
        <>
          <button type="button" className="cmp-btn" disabled aria-describedby={`${uid}-nd`}>View Details</button>
          <p className="cmp-muted cmp-nd" id={`${uid}-nd`}>A detail page for this model is not available yet.</p>
        </>
      )}
    </article>
  )
}

function AddDialog({ products, onPick, onClose }: { products: CompareProduct[]; onPick: (p: CompareProduct) => void; onClose: () => void }) {
  const titleId = useId()
  const cardRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const reduced = useReducedMotion() ?? false

  useEffect(() => {
    const body = document.body
    const before = { overflow: body.style.overflow, paddingRight: body.style.paddingRight }
    const scrollbar = window.innerWidth - document.documentElement.clientWidth
    body.style.overflow = 'hidden'
    if (scrollbar > 0) body.style.paddingRight = `${scrollbar}px`
    const raf = requestAnimationFrame(() => closeRef.current?.focus())
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); onClose(); return }
      if (e.key !== 'Tab' || !cardRef.current) return
      const items = Array.from(cardRef.current.querySelectorAll<HTMLElement>('button:not([disabled]), a[href]'))
      if (!items.length) return
      const first = items[0], last = items[items.length - 1], active = document.activeElement
      if (e.shiftKey && (active === first || !cardRef.current.contains(active))) { e.preventDefault(); last.focus() }
      else if (!e.shiftKey && (active === last || !cardRef.current.contains(active))) { e.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      cancelAnimationFrame(raf)
      document.removeEventListener('keydown', onKey)
      body.style.overflow = before.overflow
      body.style.paddingRight = before.paddingRight
    }
  }, [onClose])

  return createPortal(
    <motion.div className="cmp-dlg-back" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduced ? 0 : 0.18 }}
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <motion.div ref={cardRef} className="cmp-dlg" role="dialog" aria-modal="true" aria-labelledby={titleId}
        initial={reduced ? false : { opacity: 0, y: 14, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8 }} transition={{ duration: reduced ? 0 : 0.22 }}>
        <div className="cmp-dlg-head">
          <h3 id={titleId}>Add an iPhone</h3>
          <button ref={closeRef} type="button" className="cmp-remove" onClick={onClose} aria-label="Close"><X size={18} aria-hidden="true" /></button>
        </div>
        {products.length ? (
          <ul className="cmp-dlg-list">
            {products.map((p) => (
              <li key={p.id}>
                <button type="button" className="cmp-pick" onClick={() => onPick(p)}>
                  <Thumb src={p.imageUrl} alt="" className="cmp-pick-img" />
                  <span className="cmp-pick-text"><strong>{p.name}</strong>{p.description && <span>{p.description}</span>}</span>
                  <Plus size={18} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        ) : <p className="cmp-state">No other iPhones are published yet. Check back soon.</p>}
      </motion.div>
    </motion.div>,
    document.body,
  )
}

function CellView({ cell }: { cell: CompareCell }) {
  const r = cell.row
  if (!r || cell.missing) return <span className="cmp-na">Not available</span>
  return (
    <>
      {r.status && <span className={`cmp-pill cmp-pill--${r.status}`}>{r.status === 'included' ? 'Included' : r.status === 'not-included' ? 'Not included' : 'Sold separately'}</span>}
      {r.value && <strong className="cmp-val">{r.value}</strong>}
      {r.detail && <span className="cmp-det">{r.detail}</span>}
      {r.chips && <span className="cmp-cellchips">{r.chips.map((c) => <span key={c}>{c}</span>)}</span>}
      {r.lines && <ul className="cmp-lines">{r.lines.map((l, i) => <li key={i}>{l}</li>)}</ul>}
    </>
  )
}

/* ---------- section ---------- */

export default function CompareSection() {
  const reduced = useReducedMotion() ?? false
  const [catalog, setCatalog] = useState<Catalog>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const [extraIds, setExtraIds] = useState<string[]>([])
  const [details, setDetails] = useState<Record<string, Detail>>({})
  const [choices, setChoices] = useState<Record<string, Choice>>({})
  const [showDiff, setShowDiff] = useState(false)
  const [open, setOpen] = useState<Set<string>>(() => new Set())
  const [picker, setPicker] = useState(false)
  const addRef = useRef<HTMLButtonElement>(null)
  const requested = useRef(new Set<string>())
  const switchId = useId()

  useEffect(() => {
    let cancelled = false
    setCatalog({ status: 'loading' })
    fetchCatalog()
      .then((products) => { if (!cancelled) setCatalog({ status: 'ready', products }) })
      .catch((e: unknown) => { if (!cancelled) setCatalog({ status: 'error', message: errText(e, 'Could not load the products.') }) })
    return () => { cancelled = true }
  }, [attempt])

  const products = catalog.status === 'ready' ? catalog.products : null
  const base = useMemo(() => products?.find((p) => p.id === BASE_PRODUCT_ID) ?? null, [products])
  const selected = useMemo(() => {
    if (!products || !base) return []
    const extra = extraIds.map((id) => products.find((p) => p.id === id)).filter((p): p is CompareProduct => Boolean(p))
    return [base, ...extra]
  }, [products, base, extraIds])
  const pickable = useMemo(() => (products ?? []).filter((p) => isPickable(p) && !extraIds.includes(p.id)), [products, extraIds])

  const loadDetail = useCallback((id: string) => {
    requested.current.add(id)
    setDetails((d) => ({ ...d, [id]: { options: { status: 'loading' }, specs: { status: 'loading' } } }))
    fetchProductOptions(id)
      .then((data) => setDetails((d) => ({ ...d, [id]: { ...d[id], options: { status: 'ready', data } } })))
      .catch((e: unknown) => setDetails((d) => ({ ...d, [id]: { ...d[id], options: { status: 'error', message: errText(e, 'Request failed.') } } })))
    getProductSpecs(id)
      .then((data) => setDetails((d) => ({ ...d, [id]: { ...d[id], specs: { status: 'ready', data } } })))
      .catch((e: unknown) => setDetails((d) => ({ ...d, [id]: { ...d[id], specs: { status: 'error', message: errText(e, 'Request failed.') } } })))
  }, [])

  useEffect(() => {
    for (const p of selected) if (!requested.current.has(p.id)) loadDetail(p.id)
  }, [selected, loadDetail])

  const retry = (id: string) => { requested.current.delete(id); loadDetail(id) }
  const setChoice = (id: string, c: Choice) => setChoices((m) => ({ ...m, [id]: c }))
  const closePicker = useCallback(() => { setPicker(false); addRef.current?.focus() }, [])
  const add = (p: CompareProduct) => {
    setExtraIds((ids) => (ids.includes(p.id) || ids.length >= MAX_PRODUCTS - 1 ? ids : [...ids, p.id]))
    setPicker(false)
  }
  // All categories start collapsed; opening one closes the others, clicking an open one collapses it.
  const toggleCat = (id: string) => setOpen((s) => (s.has(id) ? new Set<string>() : new Set<string>([id])))

  // The comparison is computed once from already loaded data: flipping the toggle never touches the database.
  const records = useMemo(
    () => selected.map((p) => { const s = details[p.id]?.specs; return s?.status === 'ready' ? s.data : null }),
    [selected, details],
  )
  const model = useMemo(() => buildCompareModel(records), [records])
  const anyDiff = model.some((c) => c.diffCount > 0)
  const specsLoading = selected.some((p) => details[p.id]?.specs.status === 'loading' || !details[p.id])
  const unverified = selected.some((_, i) => records[i] && records[i]?.verified !== true)
  const n = selected.length
  const full = n >= MAX_PRODUCTS

  return (
    <section className="cmp" id="compare" aria-labelledby="cmp-title">
      <div className="cmp-inner">
        <motion.header className="cmp-head cmp-headcard" variants={CMP_HEAD} initial={reduced ? false : 'hidden'} whileInView="show" viewport={{ once: true, amount: 0.3 }}>
          <motion.p className="cmp-eyebrow" variants={textIn} custom={0.1}>COMPARE IPHONES</motion.p>
          <h2 id="cmp-title" className="cmp-title"><MaskLine inherit delay={0.25}>Find your perfect iPhone.</MaskLine></h2>
          <motion.p className="cmp-lead" variants={textIn} custom={0.45}>Compare key features, specifications and pricing side by side to choose the iPhone that&rsquo;s right for you.</motion.p>
          <div className="cmp-controls">
            <div className="cmp-toggle">
              <button id={switchId} type="button" role="switch" aria-checked={showDiff} className={`cmp-switch${showDiff ? ' is-on' : ''}`} onClick={() => setShowDiff((v) => !v)}>
                <span aria-hidden="true" />
              </button>
              <label htmlFor={switchId}>Show only differences</label>
            </div>
            <p className="cmp-count" aria-live="polite"><strong>{n}</strong> of {MAX_PRODUCTS} selected</p>
            <p className="cmp-max">You can compare up to three iPhones at a time.</p>
          </div>
        </motion.header>

        {catalog.status === 'loading' && <p className="cmp-state cmp-glass" role="status"><span className="cmp-spin" aria-hidden="true" /> Loading iPhones&hellip;</p>}
        {catalog.status === 'error' && (
          <div className="cmp-state cmp-state--err cmp-glass" role="alert">
            <span>The iPhones could not be loaded. {catalog.message}</span>
            <button type="button" className="cmp-link-btn" onClick={() => setAttempt((a) => a + 1)}>Try again</button>
          </div>
        )}
        {catalog.status === 'ready' && !base && (
          <div className="cmp-state cmp-state--err cmp-glass" role="alert">
            <span>The iPhone 18 Pro Max could not be found in the product list.</span>
            <button type="button" className="cmp-link-btn" onClick={() => setAttempt((a) => a + 1)}>Try again</button>
          </div>
        )}

        {base && (
          <>
            <div className="cmp-cards">
              <div className="cmp-cards-lead" aria-hidden="true" />
              <AnimatePresence initial={false}>
                {selected.map((p) => (
                  <motion.div key={p.id} className="cmp-slot" initial={reduced ? false : { opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.97 }} transition={{ duration: reduced ? 0 : 0.22 }}>
                    <PhoneCard
                      product={p} detail={details[p.id]} isBase={p.id === BASE_PRODUCT_ID}
                      choice={choices[p.id] ?? { colorId: null, storage: null }}
                      onChoice={(c) => setChoice(p.id, c)}
                      onRemove={() => setExtraIds((ids) => ids.filter((id) => id !== p.id))}
                      onRetry={() => retry(p.id)}
                    />
                  </motion.div>
                ))}
              </AnimatePresence>
              {!full && (
                <div className="cmp-slot">
                  <button ref={addRef} type="button" className="cmp-add cmp-glass" aria-haspopup="dialog" onClick={() => setPicker(true)}>
                    <span className="cmp-add-ico"><Plus size={26} strokeWidth={1.6} aria-hidden="true" /></span>
                    <strong>Add iPhone</strong>
                    <span>{pickable.length ? 'Choose another model to compare' : 'No other models are published yet'}</span>
                  </button>
                </div>
              )}
              {full && (
                <div className="cmp-slot">
                  <p className="cmp-limit cmp-glass" role="status">Maximum of three iPhones reached. Remove one to add a different model.</p>
                </div>
              )}
            </div>

            <div className="cmp-tablewrap cmp-glass">
              {specsLoading && <p className="cmp-state" role="status"><span className="cmp-spin" aria-hidden="true" /> Loading specifications&hellip;</p>}
              {selected.map((p) => {
                const s = details[p.id]?.specs
                return s?.status === 'error' ? (
                  <div key={p.id} className="cmp-state cmp-state--err" role="alert">
                    <span>Specifications for {p.name} could not be loaded. {s.message}</span>
                    <button type="button" className="cmp-link-btn" onClick={() => retry(p.id)}>Try again</button>
                  </div>
                ) : null
              })}

              <div className="cmp-scroll" style={{ '--cmp-n': n } as CSSProperties}>
                <table className="cmp-table">
                  <caption className="cmp-sr">Specification comparison of {selected.map((p) => p.name).join(', ')}</caption>
                  <colgroup>
                    <col className="cmp-col-lab" />
                    {selected.map((p) => <col key={p.id} />)}
                    {Array.from({ length: MAX_PRODUCTS - n }, (_, i) => <col key={`s${i}`} className="cmp-col-spare" />)}
                  </colgroup>
                  <thead>
                    <tr>
                      <th scope="col" className="cmp-th-lab">Specification</th>
                      {selected.map((p, i) => (
                        <th scope="col" key={p.id} className="cmp-th-prod">
                          <span className="cmp-th-name">{p.name}</span>
                          {records[i] && <span className={`cmp-ver${records[i]?.verified === true ? ' is-ok' : ''}`}>{records[i]?.verified === true ? 'Verified' : 'Not yet verified'}</span>}
                        </th>
                      ))}
                      {Array.from({ length: MAX_PRODUCTS - n }, (_, i) => <th key={`s${i}`} className="cmp-spare" aria-hidden="true" />)}
                    </tr>
                  </thead>

                  {model.map((cat) => {
                    const rows = showDiff ? cat.rows.filter((r) => r.diff) : cat.rows
                    if (showDiff && !rows.length) return null
                    const Icon = SPEC_ICONS[cat.ui.icon]
                    const isOpen = open.has(cat.ui.id)
                    const panel = `${switchId}-${cat.ui.id}`
                    return (
                      <tbody key={cat.ui.id} id={panel}>
                        <tr className="cmp-cat">
                          <th scope="colgroup" colSpan={1 + MAX_PRODUCTS}>
                            <button type="button" className="cmp-cat-btn" aria-expanded={isOpen} aria-controls={panel} onClick={() => toggleCat(cat.ui.id)}>
                              <span className="cmp-cat-ico"><Icon size={20} strokeWidth={1.6} aria-hidden="true" /></span>
                              <span className="cmp-cat-title">{cat.ui.title}</span>
                              {n > 1 && cat.diffCount > 0 && <span className="cmp-cat-diff">{cat.diffCount} {cat.diffCount === 1 ? 'difference' : 'differences'}</span>}
                              <ChevronDown size={18} aria-hidden="true" className={`cmp-chev${isOpen ? ' is-open' : ''}`} />
                              <span className="cmp-sr">{isOpen ? 'Collapse' : 'Expand'}</span>
                            </button>
                          </th>
                        </tr>
                        {isOpen && rows.map((r) => (
                          <tr key={r.key} className={r.diff ? 'is-diff' : undefined}>
                            <th scope="row" className="cmp-th-lab">{r.label}</th>
                            {r.cells.map((c, i) => <td key={selected[i].id} className={c.missing ? 'is-na' : undefined}><CellView cell={c} /></td>)}
                            {Array.from({ length: MAX_PRODUCTS - n }, (_, i) => <td key={`s${i}`} className="cmp-spare" aria-hidden="true" />)}
                          </tr>
                        ))}
                        {isOpen && cat.notes.length > 0 && !showDiff && (
                          <tr className="cmp-notes"><td colSpan={1 + MAX_PRODUCTS}>{cat.notes.map((nt) => <p key={nt.text} className={nt.tone === 'warning' ? 'is-warn' : undefined}>{nt.text}</p>)}</td></tr>
                        )}
                      </tbody>
                    )
                  })}
                </table>
              </div>

              {showDiff && !specsLoading && (n < 2
                ? <p className="cmp-empty">Add another iPhone to see what sets the models apart.</p>
                : !anyDiff && <p className="cmp-empty">No differences found between the known values. Missing values are not counted as differences.</p>)}
              {unverified && <p className="cmp-foot">{SPECS_VERIFICATION_NOTE}</p>}
            </div>
          </>
        )}
        {base && n === 1 && pickable.length === 0 && (
          <p className="cmp-foot cmp-foot--c"><Smartphone size={14} aria-hidden="true" /> The iPhone 18 Pro Max is the only published model right now.</p>
        )}
      </div>

      <AnimatePresence>{picker && <AddDialog key="dlg" products={pickable} onPick={add} onClose={closePicker} />}</AnimatePresence>
    </section>
  )
}
