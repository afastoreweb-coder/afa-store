import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, ChevronLeft, ChevronRight, Heart } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { PRE_OWNED_PATH } from '../data/routes'
import { usePreOwnedProducts } from '../data/preOwned/preOwnedRepository'
import { usePreOwnedWishlist } from '../lib/usePreOwnedWishlist'
import { buildPreOwnedWhatsAppUrl, formatLkr, preOwnedPath } from '../lib/preOwned'
import WhatsAppLogo from './WhatsAppLogo'
import './PreOwnedHomeSection.css'

function useCardsPerPage() {
  const calculate = () => {
    if (typeof window === 'undefined') return 4
    if (window.matchMedia('(min-width: 1000px)').matches) return 4
    if (window.matchMedia('(min-width: 700px)').matches) return 3
    return 2
  }
  const [count, setCount] = useState(calculate)
  useEffect(() => {
    const update = () => setCount(calculate())
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [])
  return count
}

/** Homepage window into the exact same admin-managed Supabase catalogue used by /pre-owned-iphones. */
export default function PreOwnedHomeSection() {
  const navigate = useNavigate()
  const { products, loading } = usePreOwnedProducts()
  const { isSaved, toggleSave } = usePreOwnedWishlist('/')
  const perPage = useCardsPerPage()
  const viewportRef = useRef<HTMLDivElement>(null)
  const [page, setPage] = useState(0)

  // Homepage shows only phones that can currently be purchased. The full listing keeps its existing sold/reserved display.
  const available = useMemo(
    () => products.filter((product) => product.availability === 'in_stock').slice(0, 8),
    [products],
  )
  const pageCount = Math.max(1, Math.ceil(available.length / perPage))
  const currentPage = Math.min(page, pageCount - 1)

  useEffect(() => { setPage(0); if (viewportRef.current) viewportRef.current.scrollLeft = 0 }, [perPage, available.length])

  const goToPage = useCallback((nextPage: number) => {
    const viewport = viewportRef.current
    const slides = viewport?.querySelectorAll<HTMLElement>('.pohs__slide')
    const startIndex = Math.min(nextPage * perPage, Math.max(0, available.length - perPage))
    const slide = slides?.[startIndex]
    if (!viewport || !slide) return
    setPage(nextPage)
    viewport.scrollTo({ left: slide.offsetLeft, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }, [available.length, perPage])

  const onScroll = useCallback(() => {
    const viewport = viewportRef.current
    if (!viewport) return
    const slides = viewport.querySelectorAll<HTMLElement>('.pohs__slide')
    if (!slides.length) return
    let closest = 0
    let distance = Number.POSITIVE_INFINITY
    slides.forEach((slide, index) => {
      const nextDistance = Math.abs(slide.offsetLeft - viewport.scrollLeft)
      if (nextDistance < distance) { distance = nextDistance; closest = index }
    })
    const lastPageStart = Math.max(0, slides.length - perPage)
    setPage(closest >= lastPageStart ? pageCount - 1 : Math.floor(closest / perPage))
  }, [pageCount, perPage])

  return (
    <section className="pohs" aria-labelledby="pohs-title">
      <div className="pohs__inner">
        <div className="pohs__heading">
          <h2 id="pohs-title">Pre-Owned iPhones</h2>
          <Link className="pohs__all" to={PRE_OWNED_PATH}>View All Pre-Owned Phones <ArrowRight size={19} aria-hidden="true" /></Link>
        </div>

        {available.length > 0 ? (
          <>
            <div className="pohs__viewport" ref={viewportRef} onScroll={onScroll}>
              <div className="pohs__track">
                {available.map((product, index) => {
                  const image = product.images[0]
                  const detailPath = preOwnedPath(product)
                  return (
                    <article className="pohs__slide" key={product.id}>
                      <div
                        className="pohs__card"
                        role="link"
                        tabIndex={0}
                        aria-label={`View ${product.name} ${product.storage} ${product.color}`}
                        onClick={(event) => { if (!(event.target as HTMLElement).closest('a, button')) navigate(detailPath) }}
                        onKeyDown={(event) => { if (event.target === event.currentTarget && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); navigate(detailPath) } }}
                      >
                        <span className="pohs__condition">{product.physical_condition}</span>
                        <button
                          className={`pohs__heart${isSaved(product.id) ? ' is-saved' : ''}`}
                          type="button"
                          aria-label={isSaved(product.id) ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`}
                          aria-pressed={isSaved(product.id)}
                          onClick={() => toggleSave(product.id)}
                        ><Heart size={21} aria-hidden="true" /></button>
                        <Link className="pohs__image-link" to={detailPath} aria-label={`View ${product.name}`}>
                          {image ? <img className="pohs__image" src={image.src} alt={image.alt || product.name} loading={index < 4 ? 'eager' : 'lazy'} decoding="async" /> : <span className="pohs__no-image">Image unavailable</span>}
                        </Link>
                        <a className="pohs__whatsapp" href={buildPreOwnedWhatsAppUrl(product)} target="_blank" rel="noopener noreferrer" aria-label={`Enquire about ${product.name} on WhatsApp`}><WhatsAppLogo /></a>
                        <div className="pohs__details">
                          <h3><Link to={detailPath}>{product.name}</Link></h3>
                          <p className="pohs__meta"><span>{product.storage}</span><i aria-hidden="true" /><span>{product.color}</span></p>
                          <p className="pohs__price">{formatLkr(product.price_lkr)}</p>
                          <Link className="pohs__arrow" to={detailPath} aria-label={`View details for ${product.name}`}><ArrowRight size={20} aria-hidden="true" /></Link>
                        </div>
                      </div>
                    </article>
                  )
                })}
              </div>
            </div>
            {pageCount > 1 && (
              <div className="pohs__navigation" aria-label="Pre-owned phone carousel controls">
                <button type="button" className="pohs__nav-arrow" aria-label="Previous pre-owned phones" onClick={() => goToPage((currentPage - 1 + pageCount) % pageCount)}><ChevronLeft size={20} /></button>
                <div className="pohs__dots" role="group" aria-label="Pre-owned phone pages">
                  {Array.from({ length: pageCount }, (_, index) => <button key={index} type="button" className={`pohs__dot${index === currentPage ? ' is-active' : ''}`} aria-label={`Page ${index + 1} of ${pageCount}`} aria-current={index === currentPage} onClick={() => goToPage(index)} />)}
                </div>
                <button type="button" className="pohs__nav-arrow" aria-label="Next pre-owned phones" onClick={() => goToPage((currentPage + 1) % pageCount)}><ChevronRight size={20} /></button>
              </div>
            )}
          </>
        ) : (
          <p className="pohs__empty" role={loading ? 'status' : undefined}>{loading ? 'Loading pre-owned iPhones…' : 'New pre-owned iPhones are coming soon.'}</p>
        )}
      </div>
    </section>
  )
}
