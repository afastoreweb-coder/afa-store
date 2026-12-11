import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertCircle, ChevronLeft, ChevronRight, Loader2 } from 'lucide-react'
import ProductCard from './ProductCard'
import { useAuth } from '../context/AuthContext'
import { useCatalogue } from '../data/CatalogueContext'
import { CATEGORY_LINK, type Product } from '../data/products'
import { rememberWishlistIntent, useWishlist } from '../lib/wishlist'
import './AppleProductsShowcase.css'

type Kind = Product['kind']

/** The six showcase categories, in the order shown. Labels and routes come from the existing CATEGORY_LINK. */
const TILES: { kind: Kind; slug: string }[] = [
  { kind: 'iphone', slug: 'iphone' },
  { kind: 'mac', slug: 'mac' },
  { kind: 'ipad', slug: 'ipad' },
  { kind: 'watch', slug: 'watch' },
  { kind: 'airpods', slug: 'airpods' },
  { kind: 'accessory', slug: 'accessories' },
]

const BASE = import.meta.env.BASE_URL.replace(/\/+$/, '')

/**
 * Image sources for a category tile, best first:
 *  1. your own render dropped into public/category/<slug>.webp or .png (overrides everything)
 *  2. the first real product photo of that category from the catalogue
 *  3. the bundled product render public/category/<slug>.svg (always present)
 * If a source fails to load, the next one is tried. A generic icon is never used.
 */
function TileImage({ slug, catalogueImage }: { slug: string; catalogueImage: string | null }) {
  const sources = useMemo(
    () => [`${BASE}/category/${slug}.webp`, `${BASE}/category/${slug}.png`, catalogueImage, `${BASE}/category/${slug}.svg`].filter((x): x is string => Boolean(x)),
    [slug, catalogueImage],
  )
  const [i, setI] = useState(0)
  const [dead, setDead] = useState(false)
  useEffect(() => { setI(0); setDead(false) }, [sources])
  // Every source failed: neutral placeholder instead of the browser's broken-image icon.
  if (dead) return <span className="aps__tile-ph" aria-hidden="true" />
  return (
    <img
      key={sources[i]}
      src={sources[Math.min(i, sources.length - 1)]}
      alt=""
      loading="lazy"
      decoding="async"
      draggable={false}
      onError={() => (i < sources.length - 1 ? setI(i + 1) : setDead(true))}
    />
  )
}

/** Cards per carousel page: 4 desktop, 2 tablet, 1 mobile. */
function usePerPage(): number {
  const calc = () => {
    if (typeof window === 'undefined') return 4
    if (window.matchMedia('(min-width: 1000px)').matches) return 4
    if (window.matchMedia('(min-width: 640px)').matches) return 2
    return 1
  }
  const [n, setN] = useState(calc)
  useEffect(() => {
    const onResize = () => setN(calc())
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])
  return n
}

/** First real product image of a product (first colour that has one). */
const productImage = (p: Product): string | null => p.colours.find((c) => c.image)?.image ?? null

export default function AppleProductsShowcase() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const { status, iphoneProducts, macProducts, ipadProducts, watchProducts, airpodsProducts, accessoryProducts } = useCatalogue()
  const { ids: savedIds, toggle } = useWishlist(user?.id ?? null)

  const byKind = useMemo<Record<Kind, Product[]>>(
    () => ({
      iphone: iphoneProducts,
      mac: macProducts,
      ipad: ipadProducts,
      watch: watchProducts,
      airpods: airpodsProducts,
      accessory: accessoryProducts,
    }),
    [iphoneProducts, macProducts, ipadProducts, watchProducts, airpodsProducts, accessoryProducts],
  )

  const [kind, setKind] = useState<Kind>('iphone')
  const [page, setPage] = useState(0)
  const perPage = usePerPage()

  const products = byKind[kind]
  // Phones and tablets (fewer than 4 cards per page) use a native swipe strip with scroll-snap and a peek of the
  // next card; desktop keeps the paged slide. In swipe mode every card is one "page" so the arrows and dots follow it.
  const swipe = perPage < 4
  const pages = Math.max(1, swipe ? products.length : Math.ceil(products.length / perPage))
  const viewportRef = useRef<HTMLDivElement>(null)
  const scrollFromUser = useRef(true)

  // Back to the first page when the category or the number of cards per page changes.
  useEffect(() => {
    setPage(0)
    if (viewportRef.current) viewportRef.current.scrollLeft = 0
  }, [kind, perPage])
  const current = Math.min(page, pages - 1)

  // Last page slides only as far as needed so it is always a full row.
  const start = Math.max(0, Math.min(current * perPage, products.length - perPage))

  const goToPage = useCallback((i: number) => {
    setPage(i)
    const vp = viewportRef.current
    const slide = vp?.querySelectorAll<HTMLElement>('.aps__slide')[i]
    if (!vp || !slide || !swipe) return
    scrollFromUser.current = false
    vp.scrollTo({ left: slide.offsetLeft - parseFloat(getComputedStyle(vp).scrollPaddingLeft || '0'), behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
    window.setTimeout(() => { scrollFromUser.current = true }, 600)
  }, [swipe])

  // Keep the arrows and dots in step with a finger swipe.
  const onViewportScroll = useCallback(() => {
    if (!swipe || !scrollFromUser.current) return
    const vp = viewportRef.current
    if (!vp) return
    const slides = vp.querySelectorAll<HTMLElement>('.aps__slide')
    if (slides.length < 2) return
    const step = slides[1].offsetLeft - slides[0].offsetLeft
    if (step > 0) setPage(Math.min(slides.length - 1, Math.max(0, Math.round(vp.scrollLeft / step))))
  }, [swipe])

  const onSave = (id: string) => {
    if (!user) {
      rememberWishlistIntent(id, '/')
      navigate('/login')
      return
    }
    toggle(id)
  }

  // Clicking anywhere on the card (except its own buttons / links) opens the product page.
  const openProduct = (e: MouseEvent<HTMLElement>, p: Product) => {
    if ((e.target as HTMLElement).closest('button, a')) return
    navigate(p.detailPath)
  }

  const renderCard = (p: Product, i: number) => (
    <div className="aps__cardwrap" onClick={(e) => openProduct(e, p)}>
      <ProductCard product={p} saved={savedIds.includes(p.id)} onToggleSave={() => onSave(p.id)} eager={i < 4} />
    </div>
  )

  const label = CATEGORY_LINK[kind].label
  const emptyMessage =
    status === 'loading'
      ? null
      : status === 'error'
        ? 'We could not load the products right now. Please try again later.'
        : `${label} are coming soon. Check back later or message us on WhatsApp.`

  return (
    <section className="aps" aria-labelledby="aps-title">
      <div className="aps__inner">
        <h2 id="aps-title" className="aps__title">
          View all <span>Apple products.</span>
        </h2>

        {/* ---------- category tiles (real product images from the catalogue) ---------- */}
        <div className="aps__tiles" role="tablist" aria-label="Apple product categories">
          {TILES.map(({ kind: k, slug }) => {
            const img = byKind[k].map(productImage).find(Boolean) ?? null
            const active = k === kind
            return (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={active}
                className={`aps__tile${active ? ' is-active' : ''}`}
                onClick={() => setKind(k)}
              >
                <span className="aps__tile-img">
                  <TileImage slug={slug} catalogueImage={img} />
                </span>
                <span className="aps__tile-name">{CATEGORY_LINK[k].label}</span>
              </button>
            )
          })}
        </div>

        {/* ---------- products ---------- */}
        {status === 'loading' && products.length === 0 ? (
          <div className="aps__state" role="status" aria-live="polite">
            <Loader2 size={26} className="aps__spin" aria-hidden="true" />
            <p>Loading products…</p>
          </div>
        ) : products.length === 0 ? (
          <div className="aps__state" role={status === 'error' ? 'alert' : undefined}>
            {status === 'error' && <AlertCircle size={26} aria-hidden="true" />}
            <p>{emptyMessage}</p>
          </div>
        ) : (
          <>
            <div className="aps__carousel">
              <div className={`aps__viewport${swipe ? ' is-swipe' : ''}`} ref={viewportRef} onScroll={onViewportScroll}>
                <div
                  className="aps__track"
                  style={{ ['--n' as string]: perPage, ['--start' as string]: start }}
                  aria-live="polite"
                >
                  {products.map((p, i) => (
                    <div className="aps__slide" key={p.id}>
                      {renderCard(p, i)}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {pages > 1 && (
              <div className="aps__nav">
                <button type="button" className="aps__arrow" aria-label="Previous products" onClick={() => goToPage((current - 1 + pages) % pages)}>
                  <ChevronLeft size={20} aria-hidden="true" />
                </button>
                {pages > 8 ? (
                  <span className="aps__count" aria-live="polite">{current + 1} / {pages}</span>
                ) : (
                <div className="aps__dots" role="group" aria-label="Product pages">
                  {Array.from({ length: pages }, (_, i) => (
                    <button
                      key={i}
                      type="button"
                      className={`aps__dot${i === current ? ' is-active' : ''}`}
                      aria-label={`Page ${i + 1} of ${pages}`}
                      aria-current={i === current}
                      onClick={() => goToPage(i)}
                    />
                  ))}
                </div>
                )}
                <button type="button" className="aps__arrow" aria-label="Next products" onClick={() => goToPage((current + 1) % pages)}>
                  <ChevronRight size={20} aria-hidden="true" />
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  )
}
