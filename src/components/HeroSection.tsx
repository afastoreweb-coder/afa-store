
import { Fragment, useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion, useReducedMotion, type Variants } from 'framer-motion'
import { ArrowRight } from 'lucide-react'
import { useCatalogue } from '../data/CatalogueContext'
import { useHeroPhones } from '../data/heroPhoneImages'
import { textIn } from '../lib/textMotion'
import PhoneCarousel from './PhoneCarousel'
import './MaskLine.css'

const INTERVAL = 5000 // each phone stays centred for 5 seconds
const PAUSE_MS = 5000 // a click on the active phone pauses autoplay for 5 seconds
const LOCK = 900

const EASE: [number, number, number, number] = [0.22, 0.8, 0.2, 1]

// Permanent welcome copy - it does not change when another phone becomes active.
const HEADING = ['The', 'iPhone', 'experience,', 'reimagined.']

const rise: Variants = {
  hidden: { opacity: 0, y: 22 },
  show: (delay: number) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.8, ease: EASE, delay },
  }),
}

const eyebrow: Variants = {
  hidden: { opacity: 0, y: 14, letterSpacing: '0.42em' },
  show: (delay: number) => ({
    opacity: 1,
    y: 0,
    letterSpacing: '0.2em',
    transition: { duration: 0.8, ease: EASE, delay },
  }),
}

// Headline words rise out of a mask one after another (translateY only; see MaskLine.css).
const word: Variants = {
  hidden: { y: '125%' },
  show: (delay: number) => ({
    y: '0%',
    transition: { duration: 0.95, ease: EASE, delay },
  }),
}

interface HeroProps {
  /** false while the logo welcome intro is still on screen; the entrance starts when it turns true. */
  ready?: boolean
}

export default function HeroSection({ ready = true }: HeroProps) {
  // Which phones the hero shows is data (up to five), not code. See src/data/heroPhones.ts and src/data/repository.ts.
  const { heroPhones } = useCatalogue()
const heroImages = useHeroPhones()

// Match the five admin positions to the carousel's existing phone order.
const heroImageKeys = ['center', 'right_1', 'right_2', 'left_2', 'left_1'] as const

// Use admin-uploaded Supabase images when available.
// Keep the original catalogue image as the fallback.
const displayHeroPhones = heroPhones.map((phone, index) => ({
  ...phone,
  image: heroImages[heroImageKeys[index]] ?? phone.image,
}))

const n = displayHeroPhones.length
  const [active, setActive] = useState(0)
  const [manualPaused, setManualPaused] = useState(false)
  const [hidden, setHidden] = useState(document.hidden)
  const reduced = useReducedMotion() ?? false
  const lastChange = useRef(0)
  const lastEdge = useRef<'left' | 'right' | null>(null)
  // Time left in the current 5s hold, so pausing (click / hidden tab) and resuming continues the same countdown.
  const remaining = useRef(INTERVAL)
  const holdStart = useRef(0)
  const holdFor = useRef(-1)

  useEffect(() => {
    if (n > 0 && active >= n) setActive(0)
  }, [n, active])

  const goTo = useCallback((i: number) => {
    if (n === 0) return
    const now = Date.now()
    if (now - lastChange.current < LOCK) return
    lastChange.current = now
    setManualPaused(false) // choosing a phone resumes autoplay with a fresh hold
    setActive(((i % n) + n) % n)
  }, [n])

  const step = useCallback((dir: 1 | -1) => {
    goTo(active + dir)
  }, [active, goTo])

  const paused = manualPaused || hidden || !ready
  const autoplay = !reduced

  // Click-to-pause lasts PAUSE_MS, then autoplay resumes by itself.
  useEffect(() => {
    if (!manualPaused) return

    const id = window.setTimeout(() => setManualPaused(false), PAUSE_MS)
    return () => window.clearTimeout(id)
  }, [manualPaused])

  // Autoplay: one timer for the active phone. A new active phone gets a full hold;
  // pausing and resuming continues with whatever time was left.
  useEffect(() => {
    if (!autoplay || paused || n === 0) return

    if (holdFor.current !== active) {
      holdFor.current = active
      remaining.current = INTERVAL
    }

    holdStart.current = Date.now()

    const id = window.setTimeout(() => {
      setActive((current) => (current + 1) % n)
      lastChange.current = Date.now()
    }, Math.max(remaining.current, 0))

    return () => {
      window.clearTimeout(id)
      remaining.current -= Date.now() - holdStart.current
    }
  }, [active, autoplay, paused, n])

  useEffect(() => {
    const onVisibility = () => setHidden(document.hidden)
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [])

  const handleMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    const bounds = e.currentTarget.getBoundingClientRect()
    const x = e.clientX - bounds.left
    const edgeWidth = Math.min(150, bounds.width * 0.12)

    let edge: 'left' | 'right' | null = null
    if (x < edgeWidth) edge = 'left'
    else if (x > bounds.width - edgeWidth) edge = 'right'

    if (!edge) {
      lastEdge.current = null
      return
    }

    if (lastEdge.current !== edge) {
      lastEdge.current = edge
      step(edge === 'left' ? -1 : 1)
    }
  }

  return (
    <section
      className="hero"
      aria-label="Featured iPhones"
      onMouseMove={handleMouseMove}
      onMouseLeave={() => { lastEdge.current = null }}
    >
      <PhoneCarousel
        phones={displayHeroPhones}
        active={active}
        ready={ready}
        onSelect={goTo}
        onStep={step}
        onTogglePause={() => setManualPaused((value) => !value)}
      />

      <div className="hero-text">
        <motion.div
          className="hero-text-inner"
          initial={reduced ? false : 'hidden'}
          animate={ready ? 'show' : 'hidden'}
        >
          <motion.p className="eyebrow" variants={eyebrow} custom={0.15}>
            WELCOME TO AFA IPHONE STORE
          </motion.p>

          <h1>
            {HEADING.map((w, i) => (
              <Fragment key={w}>
                <span className="hero-word">
                  <motion.span variants={word} custom={0.3 + i * 0.09} style={{ display: 'inline-block' }}>
                    {w}
                  </motion.span>
                </span>
                {i < HEADING.length - 1 ? ' ' : ''}
              </Fragment>
            ))}
          </h1>

          <motion.p className="desc" variants={textIn} custom={0.85}>
            Premium iPhones, MacBooks and accessories from AFA iPhone Store in Sri Lanka. Browse the
            range, compare models and order with ease.
          </motion.p>

          <div className="hero-actions">
            <motion.div variants={rise} custom={1.05}>
              <Link to="/iphones" className="primary-btn">
                Explore iPhones <ArrowRight size={18} aria-hidden="true" />
              </Link>
            </motion.div>
            <motion.div variants={rise} custom={1.15}>
              <Link to="/store" className="secondary-btn">
                View All Products
              </Link>
            </motion.div>
          </div>

        </motion.div>
      </div>
    </section>
  )
}