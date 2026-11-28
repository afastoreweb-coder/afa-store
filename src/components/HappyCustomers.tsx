import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { listPublishedCustomerPosters, type CustomerPoster } from '../data/customerPosters'
import { isSupabaseConfigured, getSupabase } from '../lib/supabase'
import './HappyCustomers.css'

export default function HappyCustomers() {
  const [posters, setPosters] = useState<CustomerPoster[]>([])
  const [selected, setSelected] = useState(0)
  const [error, setError] = useState('')
  const [tabVisible, setTabVisible] = useState(() => !document.hidden)
  const [reducedMotion, setReducedMotion] = useState(
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const touchStart = useRef<number | null>(null)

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
      setSelected((current) => (current + 1) % posters.length)
    }, 3000)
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

  const active = posters[selected]
  const orbit = useMemo(() => posters.map((poster, i) => {
    const angle = (Math.PI * 2 * i / Math.max(posters.length, 1)) - Math.PI / 2
    const rotation = -(selected * Math.PI * 2 / Math.max(posters.length, 1))
    const a = angle + rotation
    return { poster, x: 50 + Math.cos(a) * 45, y: 50 + Math.sin(a) * 45 }
  }), [posters, selected])

  if (!posters.length) return error ? <section className="afa-happy afa-happy-error" role="status">Happy Customers is temporarily unavailable.</section> : null
  const move = (delta: number) => setSelected((n) => (n + delta + posters.length) % posters.length)

  return (
    <section className="afa-happy" aria-label="Happy customers"
      onTouchStart={(e) => { touchStart.current = e.touches[0].clientX }}
      onTouchEnd={(e) => { if (touchStart.current === null) return; const dx = e.changedTouches[0].clientX - touchStart.current; if (Math.abs(dx) > 45) move(dx < 0 ? 1 : -1); touchStart.current = null }}>
      <div className="afa-happy-inner">
        <div className="afa-orbit-area">
          <div className="afa-orbit-ring" aria-hidden="true" />
          {orbit.map(({ poster, x, y }, i) => (
            <button key={poster.id} type="button" className={`afa-orbit-poster${i === selected ? ' is-selected' : ''}`}
              style={{ left: `${x}%`, top: `${y}%` }} onClick={() => setSelected(i)}
              aria-label={`View customer poster ${i + 1} of ${posters.length}`} aria-pressed={i === selected}>
              <img src={poster.image_url} alt="" loading="lazy" onError={(e) => { e.currentTarget.style.visibility = 'hidden' }} />
            </button>
          ))}
          <div className="afa-happy-copy" aria-live="polite">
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
        <div className="afa-featured-poster" key={active?.id}>
          {active && <img src={active.image_url} alt="AFA customer poster" onError={(e) => { e.currentTarget.style.visibility = 'hidden' }} />}
        </div>
        <div className="afa-happy-mobile-controls">
          <button type="button" onClick={() => move(-1)} aria-label="Previous customer poster">‹</button>
          <span>{selected + 1} / {posters.length}</span>
          <button type="button" onClick={() => move(1)} aria-label="Next customer poster">›</button>
        </div>
      </div>
    </section>
  )
}
