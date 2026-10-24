import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from 'framer-motion'
import { IPHONE_FOLD_VIDEO_URL as VIDEO_URL } from '../data/media'
import './IPhoneFold.css'

export default function IPhoneFold() {
  const reduced = useReducedMotion() ?? false
  const heroRef = useRef<HTMLElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)

  // Opening the page from the middle of the home page should start at the top.
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])

  // Plays only while the hero is on screen and the tab is visible (same behaviour as the iPhone 18 Pro Max page).
  useEffect(() => {
    const v = videoRef.current
    const sec = heroRef.current
    if (!v || !sec || failed) return
    v.muted = true // browsers only autoplay muted video
    let inView = true
    const sync = () => {
      if (reduced || document.hidden || !inView) {
        v.pause()
      } else {
        v.play().catch(() => {
          /* autoplay blocked: the first frame stays visible */
        })
      }
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        inView = entry.intersectionRatio >= 0.3
        sync()
      },
      { threshold: [0, 0.3, 0.6] },
    )
    io.observe(sec)
    document.addEventListener('visibilitychange', sync)
    sync()
    return () => {
      io.disconnect()
      document.removeEventListener('visibilitychange', sync)
    }
  }, [reduced, failed])

  return (
    <main className="fold">
      <h1 className="fold-sr">iPhone Fold</h1>
      {/* Full-screen video. The transparent navbar floats above it (see Navbar.tsx / .navbar--cinematic). */}
      <section ref={heroRef} className="fold-hero" aria-label="iPhone Fold video">
        {!failed && (
          <video
            ref={videoRef}
            className={`fold-video${ready ? ' is-ready' : ''}`}
            src={VIDEO_URL}
            autoPlay
            muted
            loop
            playsInline
            preload="auto"
            aria-hidden="true"
            onLoadedData={() => setReady(true)}
            onPlaying={() => setReady(true)}
            onError={() => setFailed(true)}
          />
        )}
      </section>
    </main>
  )
}
