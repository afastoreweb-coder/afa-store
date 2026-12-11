import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { listPublishedCustomerPosters, type CustomerPoster } from '../data/customerPosters'
import { isSupabaseConfigured, getSupabase } from '../lib/supabase'
import { ChevronLeft, ChevronRight, UserRound } from 'lucide-react'
import './HappyCustomers.css'

/** Autoplay advances every 3s; a touch, tap or arrow press holds it for 5s. */
const AUTOPLAY_MS = 3000
const RESUME_AFTER_MS = 5000

export default function HappyCustomers() {
  const [posters, setPosters] = useState<CustomerPoster[]>([])
  const [selected, setSelected] = useState(0)
  const [error, setError] = useState('')
  const [tabVisible, setTabVisible] = useState(() => !document.hidden)
  const [reducedMotion, setReducedMotion] = useState(
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const touchStart = useRef<number | null>(null)
  const touching = useRef(false)
  const holdUntil = useRef(0)
  const stripRef = useRef<HTMLDivElement>(null)
  const [failed, setFailed] = useState<Set<string>>(() => new Set())
  const markFailed = useCallback((id: string) => setFailed((prev) => (prev.has(id) ? prev : new Set(prev).add(id))), [])
  /** Any user interaction holds autoplay; it resumes ~5s after the last one. */
  const hold = useCallback(() => { holdUntil.current = Date.now() + RESUME_AFTER_MS }, [])

  const load = useCallback(async () => {
    if (!isSupabaseConfigured) { setError('Customer posters are temporarily unavailable.'); return }
    try { const rows = await listPublishedCustomerPosters(); setPosters(rows); setSelected((current) => rows.length ? current % rows.length : 0); setError('') }
    catch { setError('Customer posters could not be loaded right now.') }
  }, [])

  useEffect(() => { void load() }, [load])
  useEffect(() => {
    const supabase = getSupabase()
    if (!supabase) return
    const channel = supabase.channel('homepage-customer-posters-public')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'homepage_customer_posters' }, () => { void load() })
      .subscribe()
    return () => { void supabase.removeChannel(channel) }
  }, [load])
  // Advance every three seconds. The only runtime pause is a hidden browser tab;
  // reduced-motion users retain manual navigation without automatic movement.
  useEffect(() => {
    if (!tabVisible || reducedMotion || posters.length < 2) return
    const timer = window.setInterval(() => {
      if (touching.current || Date.now() < holdUntil.current) return
      setSelected((current) => (current + 1) % posters.length)
    }, AUTOPLAY_MS)
    return () => window.clearInterval(timer)
  }, [tabVisible, reducedMotion, posters.length])

  // Pause while the browser tab is hidden and resume when it becomes visible.
  useEffect(() => {
    const onVisibility = () => {
      const isVisible = !document.hidden
      setTabVisible(isVisible)
      if (isVisible) void load()
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [load])

  // Track live OS/browser reduced-motion preference changes.
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onPreferenceChange = (event: MediaQueryListEvent) => setReducedMotion(event.matches)
    setReducedMotion(media.matches)
    media.addEventListener('change', onPreferenceChange)
    return () => media.removeEventListener('change', onPreferenceChange)
  }, [])

  // Keep the selected thumbnail centred in the strip (scrolls the strip only, never the page).
  useEffect(() => {
    const strip = stripRef.current
    const thumb = strip?.children[selected] as HTMLElement | undefined
    if (!strip || !thumb) return
    const left = thumb.offsetLeft - (strip.clientWidth - thumb.offsetWidth) / 2
    strip.scrollTo({ left, behavior: reducedMotion ? 'auto' : 'smooth' })
  }, [selected, posters.length, reducedMotion])

  const active = posters[selected]
  const orbit = useMemo(() => posters.map((poster, i) => {
    const angle = (Math.PI * 2 * i / Math.max(posters.length, 1)) - Math.PI / 2
    const rotation = -(selected * Math.PI * 2 / Math.max(posters.length, 1))
    const a = angle + rotation
    return { poster, x: 50 + Math.cos(a) * 45, y: 50 + Math.sin(a) * 45 }
  }), [posters, selected])

  if (!posters.length) {
    return error
      ? <section className="afa-happy" aria-label="Happy customers"><p className="afa-happy-error" role="status">Happy Customers is temporarily unavailable.</p></section>
      : null
  }
  const many = posters.length > 1
  const move = (delta: number) => { hold(); setSelected((n) => (n + delta + posters.length) % posters.length) }
  const choose = (i: number) => { hold(); setSelected(i) }
  const photo = (poster: CustomerPoster, alt: string) =>
    failed.has(poster.id)
      ? <span className="afa-happy-ph" role="img" aria-label="Photo unavailable"><UserRound aria-hidden="true" /></span>
      : <img src={poster.image_url} alt={alt} loading="lazy" onError={() => markFailed(poster.id)} />

  return (
    <section className="afa-happy" aria-label="Happy customers">
      <div className="afa-happy-inner">
        <div className="afa-orbit-area">
          <div className="afa-orbit-ring" aria-hidden="true" />
          {orbit.map(({ poster, x, y }, i) => (
            <button key={poster.id} type="button" className={`afa-orbit-poster${i === selected ? ' is-selected' : ''}`}
              style={{ left: `${x}%`, top: `${y}%` }} onClick={() => choose(i)}
              aria-label={`View customer poster ${i + 1} of ${posters.length}`} aria-pressed={i === selected}>
              {photo(poster, '')}
            </button>
          ))}
          <div className="afa-happy-copy" aria-live="polite" aria-atomic="true">
            <span className="afa-happy-eyebrow">AFA MOBILE</span>
            <h2>Happy customers</h2>
            <p>{selected + 1} of {posters.length}</p>
            {/* Only the saved customer rating is shown; a poster without a rating shows no stars. */}
            {active?.rating ? (
              <div className="afa-happy-stars" role="img" aria-label={`${active.rating} out of 5 stars`}>
                {'★'.repeat(active.rating)}<span className="afa-happy-star-off">{'★'.repeat(5 - active.rating)}</span>
              </div>
            ) : null}
            {active?.review_text ? <blockquote className="afa-happy-review">{active.review_text}</blockquote> : null}
            {active?.customer_name ? <strong className="afa-happy-name">{active.customer_name}</strong> : null}
          </div>
        </div>
        <div
          className="afa-happy-stage"
          onTouchStart={(e) => { touching.current = true; hold(); touchStart.current = e.touches[0].clientX }}
          onTouchEnd={(e) => {
            touching.current = false
            hold()
            if (touchStart.current === null) return
            const dx = e.changedTouches[0].clientX - touchStart.current
            if (Math.abs(dx) > 45) move(dx < 0 ? 1 : -1)
            touchStart.current = null
          }}
          onTouchCancel={() => { touching.current = false; touchStart.current = null; hold() }}
        >
          {many && (
            <button type="button" className="afa-happy-arrow is-prev" onClick={() => move(-1)} aria-label="Previous customer">
              <ChevronLeft aria-hidden="true" />
            </button>
          )}
          <div className="afa-featured-poster" key={active?.id}>
            {active && photo(active, active.customer_name ? `${active.customer_name}, AFA customer` : 'AFA customer poster')}
          </div>
          {many && <span className="afa-happy-count" aria-hidden="true">{selected + 1} / {posters.length}</span>}
          {many && (
            <button type="button" className="afa-happy-arrow is-next" onClick={() => move(1)} aria-label="Next customer">
              <ChevronRight aria-hidden="true" />
            </button>
          )}
        </div>
        {many && (
          <div className="afa-happy-strip" ref={stripRef} role="group" aria-label="Choose a customer"
            onTouchStart={() => { touching.current = true; hold() }} onTouchEnd={() => { touching.current = false; hold() }} onTouchCancel={() => { touching.current = false }}>
            {posters.map((poster, i) => (
              <button key={poster.id} type="button" className={`afa-happy-thumb${i === selected ? ' is-selected' : ''}`}
                onClick={() => choose(i)} aria-label={`Show customer ${i + 1} of ${posters.length}`}
                aria-current={i === selected ? 'true' : undefined}>
                {photo(poster, '')}
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
