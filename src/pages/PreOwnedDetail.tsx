import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  Award, BatteryCharging, CheckCircle2, ClipboardList, FileText, HardDrive, Heart, ImageOff, Maximize2, MinusCircle, Package, Palette,
  Settings, Share2, ShieldCheck, ShoppingBag, Smartphone, X, XCircle,
} from 'lucide-react'
import ComingSoon from './ComingSoon'
import PreOwnedCard from '../components/PreOwnedCard'
import WhatsAppLogo from '../components/WhatsAppLogo'
import { findPreOwnedBySlug, loadPreOwnedProducts } from '../data/preOwned/preOwnedRepository'
import { PRE_OWNED_PATH } from '../data/routes'
import {
  buildPreOwnedEnquiryPath, buildPreOwnedWhatsAppUrl, completeDeviceChecks, discountPercent, formatLkr, readRecent, relatedPreOwned, rememberViewed,
} from '../lib/preOwned'
import { usePreOwnedWishlist } from '../lib/usePreOwnedWishlist'
import type { CheckStatus, PreOwnedProduct } from '../types/preOwned'
import './PreOwned.css'

type TabId = 'checks' | 'specs' | 'report' | 'box'

const TABS: { id: TabId; label: string; Icon: typeof Settings }[] = [
  { id: 'checks', label: 'Device Check', Icon: Settings },
  { id: 'specs', label: 'Specifications', Icon: FileText },
  { id: 'report', label: 'Condition Report', Icon: ClipboardList },
  { id: 'box', label: 'In the Box', Icon: Package },
]

/** Green tick = working, red cross = issue, grey dash = not tested. The CSS class names (is-pass / is-fail / is-none) carry the colours. */
const STATUS_VIEW: Record<CheckStatus, { Icon: typeof CheckCircle2; cls: string; aria: string; fallback: string }> = {
  working: { Icon: CheckCircle2, cls: 'is-pass', aria: 'Working', fallback: 'Working' },
  issue: { Icon: XCircle, cls: 'is-fail', aria: 'Issue detected', fallback: 'Issue detected' },
  not_tested: { Icon: MinusCircle, cls: 'is-none', aria: 'Not tested', fallback: 'Not Tested' },
}

function Empty({ children }: { children: string }) {
  return <p className="po-tab-empty">{children}</p>
}

function TabPanel({ tab, p }: { tab: TabId; p: PreOwnedProduct }) {
  if (tab === 'checks') {
    const checks = completeDeviceChecks(p.device_checks)
    if (checks.length === 0) return <Empty>The device test results for this phone have not been added yet. Message us and we will share them.</Empty>
    return (
      <ul className="po-checks" style={{ ['--rows' as string]: Math.ceil(checks.length / 2) }}>
        {checks.map((c) => {
          const v = STATUS_VIEW[c.status]
          return (
            <li key={c.key} className={v.cls}>
              <v.Icon size={22} aria-label={v.aria} />
              <b>{c.label}</b>
              <span>{c.status === 'not_tested' ? v.fallback : c.note?.trim() || v.fallback}</span>
            </li>
          )
        })}
      </ul>
    )
  }
  if (tab === 'specs') {
    if (!p.specifications?.length) return <Empty>Specifications for this phone have not been added yet.</Empty>
    return <dl className="po-kv">{p.specifications.map((s) => <div key={s.label}><dt>{s.label}</dt><dd>{s.value}</dd></div>)}</dl>
  }
  if (tab === 'report') {
    if (!p.condition_report?.length) return <Empty>The physical inspection report for this phone has not been added yet.</Empty>
    return <dl className="po-kv">{p.condition_report.map((s) => <div key={s.label}><dt>{s.label}</dt><dd>{s.value}</dd></div>)}</dl>
  }
  if (!p.box_contents?.length) return <Empty>What is included with this phone has not been confirmed yet. Ask us before you buy.</Empty>
  return (
    <ul className="po-box">
      {p.box_contents.map((b) => (
        <li key={b}>
          <Package size={20} aria-hidden="true" />
          {b}
        </li>
      ))}
    </ul>
  )
}

/** /pre-owned-iphones/:slug. One template for every pre-owned phone; it only shows what the product record contains. */
export default function PreOwnedDetail() {
  const { slug } = useParams()
  const product = findPreOwnedBySlug(slug)
  if (!product) return <ComingSoon title="Page not found" />
  return <Detail key={product.slug} p={product} />
}

function Detail({ p }: { p: PreOwnedProduct }) {
  const { isSaved, toggleSave } = usePreOwnedWishlist(`${PRE_OWNED_PATH}/${p.slug}`)
  const [imgIndex, setImgIndex] = useState(0)
  const [tab, setTab] = useState<TabId>('checks')
  const [zoom, setZoom] = useState(false)
  const [shareNote, setShareNote] = useState('')
  const [broken, setBroken] = useState<string[]>([])
  const [recent, setRecent] = useState<string[]>([])
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({})
  const closeRef = useRef<HTMLButtonElement>(null)

  const all = useMemo(() => loadPreOwnedProducts(), [])
  const related = useMemo(() => relatedPreOwned(p, all), [p, all])
  // Recently viewed skips this phone and anything already shown in the Related row.
  const recentItems = useMemo(
    () =>
      recent
        .map((s) => all.find((x) => x.slug === s))
        .filter((x): x is PreOwnedProduct => Boolean(x && x.slug !== p.slug && !related.some((r) => r.id === x.id)))
        .slice(0, 3),
    [recent, all, p.slug, related],
  )

  useEffect(() => {
    window.scrollTo(0, 0)
    setRecent(readRecent())
    rememberViewed(p.slug)
  }, [p.slug])

  useEffect(() => {
    if (!zoom) return
    const onKey = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && setZoom(false)
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    closeRef.current?.focus()
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [zoom])

  const image = p.images[imgIndex] ?? p.images[0]
  const imageOk = image && !broken.includes(image.src)
  const discount = discountPercent(p)
  const saved = isSaved(p.id)

  const onTabKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    const i = TABS.findIndex((t) => t.id === tab)
    let n = -1
    if (e.key === 'ArrowRight') n = (i + 1) % TABS.length
    else if (e.key === 'ArrowLeft') n = (i - 1 + TABS.length) % TABS.length
    else if (e.key === 'Home') n = 0
    else if (e.key === 'End') n = TABS.length - 1
    if (n < 0) return
    e.preventDefault()
    setTab(TABS[n].id)
    tabRefs.current[TABS[n].id]?.focus()
  }

  const share = async () => {
    const url = window.location.href
    const canShare = typeof navigator.share === 'function'
    try {
      if (canShare) {
        await navigator.share({ title: `${p.name} (pre-owned) | AFA Store`, url })
        return
      }
      await navigator.clipboard.writeText(url)
      setShareNote('Link copied')
    } catch {
      setShareNote(canShare ? '' : 'Copy the address from your browser')
    }
    window.setTimeout(() => setShareNote(''), 2500)
  }

  const cards: { Icon: typeof Settings; label: string; value: string }[] = [
    { Icon: BatteryCharging, label: 'Battery Health', value: typeof p.battery_health === 'number' ? `${p.battery_health}%` : 'Ask us' },
    { Icon: ShieldCheck, label: 'Condition', value: p.physical_condition },
    { Icon: Award, label: 'Warranty', value: p.warranty ?? 'Ask us' },
    { Icon: HardDrive, label: 'Storage', value: p.storage },
    { Icon: Palette, label: 'Colour', value: p.color },
    { Icon: Smartphone, label: 'SIM', value: p.sim ?? 'Ask us' },
  ]

  return (
    <main className="po-page po-page--detail">
      <nav className="po-crumbs" aria-label="Breadcrumb">
        <Link to="/">Home</Link>
        <span aria-hidden="true">›</span>
        <Link to={PRE_OWNED_PATH}>Pre-Owned iPhones</Link>
        <span aria-hidden="true">›</span>
        <span aria-current="page">{p.name} (Pre-Owned)</span>
      </nav>

      <div className="po-detail">
        <div className="po-gallery">
          {p.images.length > 1 && (
            <ul className="po-thumbs" aria-label="Photos">
              {p.images.map((im, i) => (
                <li key={im.src}>
                  <button
                    type="button"
                    className={`po-thumb${i === imgIndex ? ' is-active' : ''}`}
                    aria-label={`Show photo ${i + 1}${im.label ? `: ${im.label}` : ''}`}
                    aria-pressed={i === imgIndex}
                    onClick={() => setImgIndex(i)}
                  >
                    <img src={im.src} alt="" loading="lazy" decoding="async" draggable={false} />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="po-stage">
            {imageOk ? (
              <img key={image.src} className="po-stage-img" src={image.src} alt={image.alt} decoding="async" draggable={false} onError={() => setBroken((b) => [...b, image.src])} />
            ) : (
              <span className="po-img-missing">
                <ImageOff size={44} strokeWidth={1.25} aria-hidden="true" />
                Photo coming soon
              </span>
            )}
            {imageOk && (
              <button type="button" className="po-zoom" aria-label="View photo full screen" onClick={() => setZoom(true)}>
                <Maximize2 size={20} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        <div className="po-info">
          <div className="po-info-top">
            <div>
              <span className="po-pill">Pre-Owned</span>
              <h1>{p.name}</h1>
              <p className="po-sub po-sub--lg">
                <span>{p.storage}</span>
                <i aria-hidden="true" />
                <span>{p.color}</span>
              </p>
            </div>
            <div className="po-round-actions">
              <button type="button" className={`po-round${saved ? ' is-saved' : ''}`} aria-pressed={saved} aria-label={saved ? 'Remove from wishlist' : 'Add to wishlist'} onClick={() => toggleSave(p.id)}>
                <Heart size={21} aria-hidden="true" />
              </button>
              <button type="button" className="po-round" aria-label="Share this phone" onClick={share}>
                <Share2 size={21} aria-hidden="true" />
              </button>
            </div>
          </div>

          <p className="po-priceline">
            <b>{formatLkr(p.price_lkr)}</b>
            {discount !== null && p.previous_price_lkr && (
              <>
                <s>{formatLkr(p.previous_price_lkr)}</s>
                <em>-{discount}%</em>
              </>
            )}
          </p>
          {p.availability !== 'in_stock' && <p className="po-note">{p.availability === 'sold' ? 'This phone has been sold.' : 'This phone is reserved for a customer.'}</p>}
          {p.description && <p className="po-desc">{p.description}</p>}
          <p className="po-sr" role="status" aria-live="polite">{shareNote}</p>
          {shareNote && <p className="po-toast" aria-hidden="true">{shareNote}</p>}

          <ul className="po-cards">
            {cards.map(({ Icon, label, value }) => (
              <li key={label}>
                <Icon size={30} strokeWidth={1.5} aria-hidden="true" />
                <span>
                  <small>{label}</small>
                  <b>{value}</b>
                </span>
              </li>
            ))}
          </ul>

          <section className="po-tabs" aria-label="Phone details">
            <div className="po-tablist" role="tablist" aria-label="Phone information">
              {TABS.map(({ id, label, Icon }) => (
                <button
                  key={id}
                  ref={(el) => { tabRefs.current[id] = el }}
                  type="button"
                  role="tab"
                  id={`po-tab-${id}`}
                  aria-selected={tab === id}
                  aria-controls={`po-panel-${id}`}
                  tabIndex={tab === id ? 0 : -1}
                  className={`po-tab${tab === id ? ' is-active' : ''}`}
                  onClick={() => setTab(id)}
                  onKeyDown={onTabKey}
                >
                  <Icon size={17} aria-hidden="true" />
                  {label}
                </button>
              ))}
            </div>
            <div className="po-panel" role="tabpanel" id={`po-panel-${tab}`} aria-labelledby={`po-tab-${tab}`} tabIndex={0}>
              <TabPanel tab={tab} p={p} />
            </div>
          </section>

          <div className="po-cta">
            <Link to={buildPreOwnedEnquiryPath(p)} className="po-btn po-btn--gold">
              <ShoppingBag size={22} aria-hidden="true" />
              Enquire Now
            </Link>
            <a href={buildPreOwnedWhatsAppUrl(p)} target="_blank" rel="noopener noreferrer" className="po-btn po-btn--ghost">
              <WhatsAppLogo />
              Chat on WhatsApp
            </a>
          </div>
        </div>
      </div>

      {related.length > 0 && (
        <section className="po-more" aria-labelledby="po-related">
          <h2 id="po-related">Related Pre-Owned iPhones</h2>
          <div className="po-grid">
            {related.map((r) => (
              <PreOwnedCard key={r.id} product={r} saved={isSaved(r.id)} onToggleSave={() => toggleSave(r.id)} />
            ))}
          </div>
        </section>
      )}
      {recentItems.length > 0 && (
        <section className="po-more" aria-labelledby="po-recent">
          <h2 id="po-recent">Recently viewed</h2>
          <div className="po-grid">
            {recentItems.map((r) => (
              <PreOwnedCard key={r.id} product={r} saved={isSaved(r.id)} onToggleSave={() => toggleSave(r.id)} />
            ))}
          </div>
        </section>
      )}

      {zoom && image && (
        <div className="po-lightbox" role="dialog" aria-modal="true" aria-label={image.alt} onClick={() => setZoom(false)}>
          <button ref={closeRef} type="button" className="po-lightbox-close" aria-label="Close full screen" onClick={() => setZoom(false)}>
            <X size={26} aria-hidden="true" />
          </button>
          <img src={image.src} alt={image.alt} onClick={(e) => e.stopPropagation()} />
        </div>
      )}
    </main>
  )
}
