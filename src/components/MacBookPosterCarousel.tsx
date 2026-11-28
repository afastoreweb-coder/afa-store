
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent,
} from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { getSupabase } from '../lib/supabase'
import { posterImageUrl } from '../data/laptopPosters'
import './MacBookPosterCarousel.css'

interface HomepagePoster {
  id: string
  title: string
  image_url: string
  destination_url: string | null
  display_order: number
  starts_at: string | null
  ends_at: string | null
}

const AUTOPLAY_MS = 5000
const REFRESH_MS = 60_000

function isPublishedNow(poster: HomepagePoster): boolean {
  const now = Date.now()
  const startsAt = poster.starts_at
    ? new Date(poster.starts_at).getTime()
    : null
  const endsAt = poster.ends_at
    ? new Date(poster.ends_at).getTime()
    : null

  return (
    (startsAt === null || (Number.isFinite(startsAt) && startsAt <= now)) &&
    (endsAt === null || (Number.isFinite(endsAt) && endsAt > now))
  )
}

function isInternal(url: string): boolean {
  return url.startsWith('/') && !url.startsWith('//')
}

function isSafeDestination(url: string | null): url is string {
  if (!url) return false
  if (isInternal(url)) return true

  try {
    return ['https:', 'http:'].includes(new URL(url).protocol)
  } catch {
    return false
  }
}

const imageKey = (poster: HomepagePoster) =>
  `${poster.id}|${poster.image_url}`

export default function MacBookPosterCarousel() {
  const navigate = useNavigate()

  const [posters, setPosters] = useState<HomepagePoster[]>([])
  const [activeIndex, setActiveIndex] = useState(0)
  const [loading, setLoading] = useState(true)
  const [hasError, setHasError] = useState(false)
  const [failedImages, setFailedImages] = useState<string[]>([])

  const dragStart = useRef<number | null>(null)
  const dragged = useRef(false)
  const requestId = useRef(0)

  const loadPosters = useCallback(async () => {
    const supabase = getSupabase()

    if (!supabase) {
      setLoading(false)
      return
    }

    const thisRequest = ++requestId.current

    const { data, error } = await supabase
      .from('homepage_promotional_posters')
      .select(
        'id,title,image_url,destination_url,display_order,starts_at,ends_at',
      )
      .eq('active', true)
      .eq('publish_status', 'published')
      .order('display_order', { ascending: true })

    if (thisRequest !== requestId.current) return

    if (error) {
      console.error('Could not load homepage posters:', error.message)
      setHasError(true)
      setLoading(false)
      return
    }

    const valid = ((data ?? []) as HomepagePoster[]).filter(isPublishedNow)

    setPosters((current) =>
      JSON.stringify(current) === JSON.stringify(valid) ? current : valid,
    )

    setHasError(false)
    setLoading(false)
  }, [])

  // Load posters and keep Supabase data refreshed.
  useEffect(() => {
    const supabase = getSupabase()

    void loadPosters()

    const refreshTimer = window.setInterval(
      () => void loadPosters(),
      REFRESH_MS,
    )

    const handleWindowFocus = () => void loadPosters()
    window.addEventListener('focus', handleWindowFocus)

    const channel = supabase
      ? supabase
          .channel(`homepage-posters-${Math.random().toString(36).slice(2)}`)
          .on(
            'postgres_changes',
            {
              event: '*',
              schema: 'public',
              table: 'homepage_promotional_posters',
            },
            () => void loadPosters(),
          )
          .subscribe((status) => {
            if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
              console.warn(
                'Homepage poster Realtime is unavailable; periodic refresh remains enabled.',
              )
            }
          })
      : null

    return () => {
      window.clearInterval(refreshTimer)
      window.removeEventListener('focus', handleWindowFocus)

      if (channel && supabase) {
        void supabase.removeChannel(channel)
      }
    }
  }, [loadPosters])

  const visiblePosters = posters.filter(
    (poster) => !failedImages.includes(imageKey(poster)),
  )

  // Keep the active slide within the available poster range.
  useEffect(() => {
    if (activeIndex >= visiblePosters.length) {
      setActiveIndex(0)
    }
  }, [activeIndex, visiblePosters.length])

  // Automatic sliding: advance every five seconds.
  // This continues even when the mouse is over the laptop display.
  useEffect(() => {
    if (visiblePosters.length < 2) return

    const timer = window.setInterval(() => {
      setActiveIndex((index) => (index + 1) % visiblePosters.length)
    }, AUTOPLAY_MS)

    return () => window.clearInterval(timer)
  }, [visiblePosters.length])

  const move = useCallback(
    (direction: number) => {
      if (visiblePosters.length < 2) return

      setActiveIndex(
        (index) =>
          (index + direction + visiblePosters.length) %
          visiblePosters.length,
      )
    },
    [visiblePosters.length],
  )

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    dragStart.current = event.clientX
    dragged.current = false
  }

  const handlePointerUp = (event: PointerEvent<HTMLDivElement>) => {
    if (dragStart.current === null) return

    const delta = event.clientX - dragStart.current

    if (Math.abs(delta) > 45) {
      dragged.current = true
      move(delta < 0 ? 1 : -1)
    }

    dragStart.current = null
  }

  const current = visiblePosters[activeIndex]

  const openPoster = () => {
    if (dragged.current) {
      dragged.current = false
      return
    }

    const url = current?.destination_url ?? null

    if (!isSafeDestination(url)) return

    if (isInternal(url)) {
      navigate(url)
    } else {
      window.open(url, '_blank', 'noopener,noreferrer')
    }
  }

  if (loading) {
    return (
      <div
        className="macbook-poster-carousel macbook-poster-carousel__state"
        role="status"
        aria-label="Loading promotions"
      >
        <span className="macbook-poster-carousel__loader" />
      </div>
    )
  }

  if (hasError && visiblePosters.length === 0) {
    return (
      <div
        className="macbook-poster-carousel macbook-poster-carousel__state"
        role="status"
      >
        <span>Promotions are unavailable right now.</span>
      </div>
    )
  }

  if (visiblePosters.length === 0) {
    return (
      <div
        className="macbook-poster-carousel"
        aria-hidden="true"
      />
    )
  }

  return (
    <div
      className="macbook-poster-carousel"
      aria-label="Featured promotions"
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerCancel={() => {
        dragStart.current = null
      }}
      onKeyDown={(event) => {
        if (event.key === 'ArrowLeft') move(-1)
        if (event.key === 'ArrowRight') move(1)
      }}
      role="region"
      aria-roledescription="carousel"
    >
      {visiblePosters.map((poster, index) => (
        <button
          className={`macbook-poster-carousel__slide${
            index === activeIndex ? ' is-active' : ''
          }`}
          key={poster.id}
          type="button"
          tabIndex={index === activeIndex ? 0 : -1}
          aria-label={poster.title}
          aria-hidden={index !== activeIndex}
          onClick={openPoster}
        >
          <img
            src={posterImageUrl(poster.image_url)}
            alt={poster.title}
            draggable={false}
            onError={() =>
              setFailedImages((keys) =>
                keys.includes(imageKey(poster))
                  ? keys
                  : [...keys, imageKey(poster)],
              )
            }
          />
        </button>
      ))}

      {visiblePosters.length > 1 && (
        <>
          <button
            className="macbook-poster-carousel__arrow is-prev"
            type="button"
            aria-label="Previous poster"
            onClick={() => move(-1)}
          >
            <ChevronLeft size="60%" />
          </button>

          <button
            className="macbook-poster-carousel__arrow is-next"
            type="button"
            aria-label="Next poster"
            onClick={() => move(1)}
          >
            <ChevronRight size="60%" />
          </button>

          <div
            className="macbook-poster-carousel__dots"
            role="group"
            aria-label="Choose poster"
          >
            {visiblePosters.map((poster, index) => (
              <button
                key={poster.id}
                type="button"
                className={index === activeIndex ? 'is-active' : ''}
                aria-label={`Show poster ${index + 1}`}
                aria-current={
                  index === activeIndex ? 'true' : undefined
                }
                onClick={() => setActiveIndex(index)}
              />
            ))}
          </div>
        </>
      )}
    </div>
  )
}
