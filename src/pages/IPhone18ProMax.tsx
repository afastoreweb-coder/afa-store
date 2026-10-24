import { Fragment, useEffect, useRef, useState } from 'react'
import { motion, useReducedMotion, type Variants } from 'framer-motion'
import { useTheme } from '../context/ThemeContext'
import SpecsSection from '../components/SpecsSection'
import CompareSection from '../components/CompareSection'
import { IPHONE_18_PRO_MAX_VIDEO_URL as VIDEO_URL } from '../data/media'
import './IPhone18ProMax.css'

/** Dark mode product image from Supabase Storage (bucket: product-images). */
const PHONE_IMAGE_URL =
  'https://wbfrnfpxvvrfyxmbumvu.supabase.co/storage/v1/object/public/product-images/iphone-18-pro-max-glacier-side.png'

/**
 * Light mode product image: the bottom part (phone, light and reflection, no text) of the light
 * reference design. It lives in /public/hero. You can upload it to Supabase later and paste its URL here.
 */
const PHONE_IMAGE_LIGHT_URL = '/hero/iphone-18-pro-max-glacier-side-light.jpg'

const HEADLINE = 'Designed to stand out. Built to inspire.'

const EASE: [number, number, number, number] = [0.22, 0.8, 0.2, 1]

// Text animation: lines of the title slide up out of a mask, headline words rise one by one,
// the description softly fades in, then the phone floats up. Everything is staggered.
const group: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.12, delayChildren: 0.05 } },
}
const lineUp: Variants = {
  hidden: { y: '108%', opacity: 0, filter: 'blur(10px)' },
  show: { y: '0%', opacity: 1, filter: 'blur(0px)', transition: { duration: 1.1, ease: EASE } },
}
const words: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.07, delayChildren: 0.08 } },
}
const word: Variants = {
  hidden: { y: 18, opacity: 0, filter: 'blur(6px)' },
  show: { y: 0, opacity: 1, filter: 'blur(0px)', transition: { duration: 0.8, ease: EASE } },
}
const soft: Variants = {
  hidden: { y: 16, opacity: 0, filter: 'blur(6px)' },
  show: { y: 0, opacity: 1, filter: 'blur(0px)', transition: { duration: 1, ease: EASE } },
}
const phoneIn: Variants = {
  hidden: { opacity: 0, y: 46, scale: 1.04, filter: 'blur(12px)' },
  show: {
    opacity: 1, y: 0, scale: 1, filter: 'blur(0px)',
    transition: { duration: 1.5, ease: EASE, delay: 0.5 },
  },
}

export default function IPhone18ProMax() {
  const reduced = useReducedMotion() ?? false
  const { theme } = useTheme()
  const videoRef = useRef<HTMLVideoElement>(null)
  const heroRef = useRef<HTMLElement>(null)
  const [ready, setReady] = useState(false)
  const [videoFailed, setVideoFailed] = useState(false)
  const [failedSrc, setFailedSrc] = useState<string | null>(null)

  const imageSrc = theme === 'light' ? PHONE_IMAGE_LIGHT_URL : PHONE_IMAGE_URL

  // Opening the page from the middle of the home page should start at the top.
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])

  // The video plays only while the first section is on screen and the tab is visible.
  // Scroll down to the other sections and it pauses; scroll back up and it carries on.
  useEffect(() => {
    const v = videoRef.current
    const sec = heroRef.current
    if (!v || !sec || videoFailed) return
    v.muted = true // React does not always set the attribute, and browsers only autoplay muted video
    let inView = true
    const sync = () => {
      if (reduced || document.hidden || !inView) {
        v.pause() // reduced motion: stays on a still frame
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
  }, [reduced, videoFailed])

  const headlineWords = HEADLINE.split(' ')

  return (
    <main className="pm">
      {/* 1. Video only: no text, no overlay, no gradient. If it cannot load, the section is simply plain black. */}
      <section ref={heroRef} className="pm-hero" aria-label="iPhone 18 Pro Max video">
        {!videoFailed && (
          <video
            ref={videoRef}
            className={`pm-video${ready ? ' is-ready' : ''}`}
            src={VIDEO_URL}
            autoPlay
            muted
            loop
            playsInline
            preload="auto"
            aria-hidden="true"
            onLoadedData={() => setReady(true)}
            onPlaying={() => setReady(true)}
            onError={() => setVideoFailed(true)}
          />
        )}
      </section>

      {/* 2. One screen: heading, headline, description, then the phone. */}
      <section className="pm-intro" aria-labelledby="pm-title">
        <motion.div
          className="pm-intro-copy"
          variants={group}
          initial={reduced ? false : 'hidden'}
          whileInView="show"
          viewport={{ once: true, amount: 0.35 }}
        >
          <h2 id="pm-title" className="pm-title">
            <span className="pm-line pm-line--1">
              <motion.span variants={lineUp}>iPhone 18</motion.span>
            </span>
            <span className="pm-line pm-line--2">
              <motion.span variants={lineUp}>Pro Max</motion.span>
            </span>
          </h2>
          <motion.p className="pm-headline" variants={words} aria-label={HEADLINE}>
            {headlineWords.map((w, i) => (
              <Fragment key={i}>
                <motion.span className="pm-word" variants={word} aria-hidden="true">
                  {w}
                </motion.span>
                {i < headlineWords.length - 1 ? ' ' : null}
              </Fragment>
            ))}
          </motion.p>
          <motion.p className="pm-desc" variants={soft}>
            Experience premium design, powerful performance, and elegant details in every moment.
          </motion.p>
        </motion.div>

        {failedSrc !== imageSrc && (
          <div className="pm-phone-slot">
            <motion.div
              className="pm-phone"
              initial={reduced ? false : 'hidden'}
              whileInView="show"
              viewport={{ once: true, amount: 0.2 }}
              variants={phoneIn}
            >
              <span className="pm-glow" aria-hidden="true" />
              <img
                key={imageSrc}
                src={imageSrc}
                alt="iPhone 18 Pro Max, side view"
                decoding="async"
                onError={() => setFailedSrc(imageSrc)}
              />
            </motion.div>
          </div>
        )}
      </section>

      {/* 3 + 4. Specifications and Compare sit on a plain themed background (no galaxy / stars / rocks),
          so there is no seam between the two sections. */}
      <div className="pm-space">
        {/* 3. Specifications: liquid-glass panel + burgundy phone. */}
        <SpecsSection sharedScene />
        {/* 4. Compare iPhones: directly under Specifications. */}
        <CompareSection />
      </div>
    </main>
  )
}
