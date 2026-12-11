import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Heart, ImageOff, Maximize2, Play, Share2, ShoppingBag, VideoOff, X } from 'lucide-react'
import ComingSoon from './ComingSoon'
import PreOwnedCard from '../components/PreOwnedCard'
import WhatsAppLogo from '../components/WhatsAppLogo'
import { usePreOwnedProducts } from '../data/preOwned/preOwnedRepository'
import { PRE_OWNED_PATH } from '../data/routes'
import { buildPreOwnedEnquiryPath, buildPreOwnedWhatsAppUrl, discountPercent, formatLkr, readRecent, relatedPreOwned, rememberViewed } from '../lib/preOwned'
import { usePreOwnedWishlist } from '../lib/usePreOwnedWishlist'
import type { PreOwnedProduct } from '../types/preOwned'
import './PreOwned.css'

type StatusVariant = 'available' | 'sold' | 'reserved'

const STATUS_LABEL: Record<StatusVariant, string> = { available: 'Available', sold: 'Sold', reserved: 'Reserved' }

/** One availability pill for every state. Static: the colours come from the `po-avail--<variant>` class, nothing animates. */
function StatusPill({ variant }: { variant: StatusVariant }) {
  return (
    <p className={`po-avail po-avail--${variant}`}>
      <span className="po-avail-dot" aria-hidden="true">
        <span className="po-avail-core" />
      </span>
      {STATUS_LABEL[variant]}
    </p>
  )
}

const COUNT_MS = 1200
const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3)
const prefersReducedMotion = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Counts from 0 up to `target` over ~1.2 s with smooth easing, once when the page loads (and again only if the real value changes).
 * Reduced motion: returns the target straight away. The frame callback is cancelled on unmount.
 */
function useCountUp(target: number): number {
  const [value, setValue] = useState(() => (prefersReducedMotion() ? target : 0))
  useEffect(() => {
    if (prefersReducedMotion()) { setValue(target); return }
    let frame = 0
    let start: number | null = null
    const tick = (now: number) => {
      if (start === null) start = now
      const t = Math.min(1, (now - start) / COUNT_MS)
      setValue(Math.round(target * easeOutCubic(t)))
      if (t < 1) frame = requestAnimationFrame(tick)
    }
    setValue(0)
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [target])
  return value
}

/** The Battery Health card: the real percentage counts up and a green bar fills to the same value. Shows a plain note when nothing is recorded. */
function BatteryCard({ health }: { health: number | null | undefined }) {
  const recorded = typeof health === 'number' && Number.isFinite(health)
  const target = recorded ? Math.min(100, Math.max(0, Math.round(health as number))) : 0
  const shown = useCountUp(target)
  return (
    <li className="po-battery">
      <small>Battery Health</small>
      {recorded ? (
        <>
          <b aria-label={`Battery health ${target} percent`}>{shown}%</b>
          <span className="po-battery-track" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={target} aria-label="Battery health">
            <span className="po-battery-fill" style={{ width: `${shown}%` }} />
          </span>
        </>
      ) : (
        <b>Not recorded</b>
      )}
    </li>
  )
}

/** /pre-owned-iphones/:slug. One template for every pre-owned phone; it only shows what the product record contains. */
export default function PreOwnedDetail() {
  const { slug } = useParams()
  const { products, loading } = usePreOwnedProducts()
  const product = products.find((x) => x.slug === slug)
  if (!product && loading) return <main className="po-page"><div className="po-empty"><p role="status">Loading…</p></div></main>
  if (!product) return <ComingSoon title="Page not found" />
  return <Detail key={product.slug} p={product} all={products} />
}

function Detail({ p, all }: { p: PreOwnedProduct; all: PreOwnedProduct[] }) {
  const { isSaved, toggleSave } = usePreOwnedWishlist(`${PRE_OWNED_PATH}/${p.slug}`)
  const [imgIndex, setImgIndex] = useState(0)
  const [zoom, setZoom] = useState(false)
  const [showVideo, setShowVideo] = useState(false)
  const [videoBroken, setVideoBroken] = useState(false)
  const [shareNote, setShareNote] = useState('')
  const [broken, setBroken] = useState<string[]>([])
  const [recent, setRecent] = useState<string[]>([])
  const closeRef = useRef<HTMLButtonElement>(null)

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
  const videoUrl = p.video_url
  const hasVideo = Boolean(videoUrl)
  const playingVideo = hasVideo && showVideo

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

  // Availability comes straight from the product record, so exactly one pill is ever shown.
  const statusVariant: StatusVariant = p.availability === 'in_stock' ? 'available' : p.availability === 'sold' ? 'sold' : 'reserved'

  const highlights: { label: string; value: string }[] = [
    { label: 'Physical Condition', value: p.physical_condition || 'Not specified' },
    { label: 'Warranty', value: p.warranty ?? 'Not specified' },
    { label: 'SIM Type', value: p.sim ?? 'Not specified' },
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
          {(p.images.length > 1 || hasVideo) && (
            <ul className="po-thumbs" aria-label={hasVideo ? 'Photos and video' : 'Photos'}>
              {p.images.map((im, i) => (
                <li key={im.src}>
                  <button
                    type="button"
                    className={`po-thumb${!playingVideo && i === imgIndex ? ' is-active' : ''}`}
                    aria-label={`Show photo ${i + 1}${im.label ? `: ${im.label}` : ''}`}
                    aria-pressed={!playingVideo && i === imgIndex}
                    onClick={() => { setShowVideo(false); setImgIndex(i) }}
                  >
                    <img src={im.src} alt="" loading="lazy" decoding="async" draggable={false} />
                  </button>
                </li>
              ))}
              {hasVideo && (
                <li>
                  <button
                    type="button"
                    className={`po-thumb po-thumb--video${playingVideo ? ' is-active' : ''}`}
                    aria-label="Play product video"
                    aria-pressed={playingVideo}
                    onClick={() => setShowVideo(true)}
                  >
                    {!videoBroken && <video src={`${videoUrl}#t=0.5`} muted playsInline preload="metadata" tabIndex={-1} aria-hidden="true" onError={() => setVideoBroken(true)} />}
                    <span className="po-thumb-play"><Play size={12} fill="currentColor" aria-hidden="true" /></span>
                  </button>
                </li>
              )}
            </ul>
          )}
          <div className="po-stage">
            {playingVideo ? (
              videoBroken ? (
                <span className="po-img-missing">
                  <VideoOff size={44} strokeWidth={1.25} aria-hidden="true" />
                  The video could not be loaded
                </span>
              ) : (
                <video key={videoUrl} className="po-stage-video" src={videoUrl} controls playsInline preload="metadata" aria-label={`${p.name} product video`} onError={() => setVideoBroken(true)} />
              )
            ) : imageOk ? (
              <img key={image.src} className="po-stage-img" src={image.src} alt={image.alt} decoding="async" draggable={false} onError={() => setBroken((b) => [...b, image.src])} />
            ) : (
              <span className="po-img-missing">
                <ImageOff size={44} strokeWidth={1.25} aria-hidden="true" />
                Photo coming soon
              </span>
            )}
            {hasVideo && !playingVideo && (
              <span className="po-video-badge">
                <Play size={11} fill="currentColor" aria-hidden="true" />
                Video Available
              </span>
            )}
            {imageOk && !playingVideo && (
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

          <div className="po-pricerow">
            <p className="po-priceline">
              <b>{formatLkr(p.price_lkr)}</b>
              {discount !== null && p.previous_price_lkr && (
                <>
                  <s>{formatLkr(p.previous_price_lkr)}</s>
                  <em>-{discount}%</em>
                </>
              )}
            </p>
            <StatusPill variant={statusVariant} />
          </div>
          <p className="po-sr" role="status" aria-live="polite">{shareNote}</p>
          {shareNote && <p className="po-toast" aria-hidden="true">{shareNote}</p>}

          <section className="po-section" aria-labelledby="po-highlights">
            <h2 id="po-highlights">Key Highlights</h2>
            <ul className="po-highlights">
              <BatteryCard health={p.battery_health} />
              {highlights.map(({ label, value }) => (
                <li key={label}>
                  <small>{label}</small>
                  <b>{value}</b>
                </li>
              ))}
            </ul>
          </section>

          {p.description?.trim() && (
            <section className="po-section" aria-labelledby="po-description">
              <h2 id="po-description">Description</h2>
              <p className="po-desc">{p.description}</p>
            </section>
          )}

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
