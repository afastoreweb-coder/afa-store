import { useCallback, useMemo, useRef, useState, type CSSProperties } from 'react'
import { motion, useReducedMotion, type Variants } from 'framer-motion'
import { ChevronRight, Play } from 'lucide-react'
import { useTheme } from '../context/ThemeContext'
import { SPEC_CATEGORY_UI } from '../data/iphoneSpecs'
import { SPACE_SCENE_IMAGE } from '../data/media'
import { IPHONE_18_PRO_MAX_PRODUCT_ID, useProductSpecs } from '../lib/productSpecs'
import { buildCategory } from '../lib/specsFromJson'
import { SPEC_ICONS } from './specIcons'
import SpaceScene from './SpaceScene'
import SpecDetailModal from './SpecDetailModal'
import './SpecsSection.css'

/** Burgundy product render from Supabase Storage (bucket: product-images). */
const PHONE_URL =
  'https://wbfrnfpxvvrfyxmbumvu.supabase.co/storage/v1/object/public/product-images/iphone-18-pro-max-burgundy.png'
/** YouTube review (privacy-friendly embed). The plain link is the fallback if embedding is disabled. */
const REVIEW_EMBED = 'https://www.youtube-nocookie.com/embed/ku7MWOaPz6k'
const REVIEW_LINK = 'https://youtu.be/ku7MWOaPz6k'

import { textIn } from '../lib/textMotion'
import MaskLine from './MaskLine'

const EASE: [number, number, number, number] = [0.22, 0.8, 0.2, 1]
const rise: Variants = {
  hidden: { opacity: 0, y: 26 },
  show: (d: number) => ({ opacity: 1, y: 0, transition: { duration: 0.9, ease: EASE, delay: d } }),
}

/**
 * sharedScene: the page draws ONE SpaceScene behind this section and the Compare section below it,
 * so this section must not mount its own (default: it does, so it still works on its own).
 */
export default function SpecsSection({ sharedScene = false }: { sharedScene?: boolean }) {
  const reduced = useReducedMotion() ?? false
  const { theme } = useTheme()
  const light = theme === 'light'
  const [openId, setOpenId] = useState<string | null>(null)
  const triggerRef = useRef<HTMLElement | null>(null)   // the card that opened the panel, so focus can go back to it
  const [phoneFailed, setPhoneFailed] = useState(false)
  const [ratio, setRatio] = useState(0.95)   // width / height of the real phone image, read once it loads

  // Specification values come from Supabase (product_specs); only titles / icons / short lines live in the code.
  const { state, reload } = useProductSpecs(IPHONE_18_PRO_MAX_PRODUCT_ID)
  const record = state.status === 'ready' ? state.record : null
  const categories = useMemo(
    () => SPEC_CATEGORY_UI.map((ui) => buildCategory(ui, record?.fields[ui.dbField])),
    [record],
  )
  const ready = state.status === 'ready'
  const active = ready ? categories.find((c) => c.id === openId) ?? null : null
  const close = useCallback(() => {
    setOpenId(null)
    triggerRef.current?.focus()
  }, [])

  return (
    <section className="s3" id="specifications" aria-labelledby="s3-title">
      {!sharedScene && <SpaceScene imageUrl={SPACE_SCENE_IMAGE} light={light} />}

      <div className="s3-grid">
        <motion.div
          className="s3-panel glass"
          initial={reduced ? false : 'hidden'}
          whileInView="show"
          viewport={{ once: true, amount: 0.15 }}
          variants={rise}
          custom={0}
        >
          <motion.p className="s3-label" variants={textIn} custom={0.15}>SPECIFICATIONS</motion.p>
          <h2 id="s3-title" className="s3-title">
            <MaskLine inherit delay={0.3}>Engineered</MaskLine>
            <MaskLine inherit delay={0.42}>
              for what&rsquo;s <span className="s3-accent">next.</span>
            </MaskLine>
          </h2>
          <motion.p className="s3-desc" variants={textIn} custom={0.5}>
            A powerful combination of cutting-edge technology, intelligent design, and uncompromising performance.
          </motion.p>

          {state.status === 'loading' && (
            <p className="spec-state" role="status">
              <span className="spec-spinner" aria-hidden="true" /> Loading specifications&hellip;
            </p>
          )}
          {(state.status === 'error' || state.status === 'empty') && (
            <div className="spec-state spec-state--error" role="alert">
              <span>
                {state.status === 'error'
                  ? `Specifications could not be loaded. ${state.message}`
                  : 'No specifications were found for this product yet.'}
              </span>
              <button type="button" className="spec-retry" onClick={reload}>Try again</button>
            </div>
          )}

          <div className="spec-grid" aria-busy={state.status === 'loading'}>
            {categories.map(({ id, title, cardDesc, icon }) => {
              const Icon = SPEC_ICONS[icon]
              return (
                <div key={id} className={`spec-card glass${ready ? '' : ' is-loading'}`}>
                  <button
                    type="button"
                    className="spec-head"
                    aria-haspopup="dialog"
                    disabled={!ready}
                    onClick={(e) => {
                      triggerRef.current = e.currentTarget
                      setOpenId(id)
                    }}
                  >
                    <span className="spec-icon"><Icon size={26} strokeWidth={1.6} aria-hidden="true" /></span>
                    <span className="spec-text">
                      <span className="spec-title">{title}</span>
                      <span className="spec-sub">{cardDesc}</span>
                    </span>
                    <span className="spec-arrow"><ChevronRight size={18} strokeWidth={2} aria-hidden="true" /></span>
                  </button>
                </div>
              )
            })}
          </div>
        </motion.div>

        <motion.div
          className="s3-media"
          initial={reduced ? false : 'hidden'}
          whileInView="show"
          viewport={{ once: true, amount: 0.15 }}
          variants={rise}
          custom={0.2}
        >
          <div className="s3-media-in" style={{ '--phone-ratio': ratio } as CSSProperties}>
            {!phoneFailed && (
              <div className="s3-stage">
                <span className="s3-frame" aria-hidden="true" />
                <span className="s3-glow" aria-hidden="true" />
                <svg className="s3-orbits" viewBox="0 0 600 700" aria-hidden="true">
                  <defs>
                    <linearGradient id="s3-trail" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0" stopColor="var(--ac)" stopOpacity="0" />
                      <stop offset="0.5" stopColor="var(--ac)" stopOpacity="0.85" />
                      <stop offset="1" stopColor="var(--ac)" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  <g className="s3-orbit-a">
                    <ellipse cx="300" cy="350" rx="292" ry="118" transform="rotate(-24 300 350)" />
                    <ellipse cx="300" cy="350" rx="262" ry="96" transform="rotate(34 300 350)" />
                    {!reduced && (
                      <circle r="3.2" className="s3-comet" transform="rotate(-24 300 350)">
                        <animateMotion dur="9s" repeatCount="indefinite" path="M8 350 a292 118 0 1 0 584 0 a292 118 0 1 0 -584 0" />
                      </circle>
                    )}
                  </g>
                  <g className="s3-orbit-b">
                    <ellipse cx="300" cy="350" rx="300" ry="150" transform="rotate(8 300 350)" strokeDasharray="2 12" />
                  </g>
                </svg>
                <img
                  className="s3-phone"
                  src={PHONE_URL}
                  alt="iPhone 18 Pro Max in burgundy, front and back"
                  decoding="async"
                  onLoad={(e) => {
                    const { naturalWidth: w, naturalHeight: h } = e.currentTarget
                    if (w && h) setRatio(w / h)
                  }}
                  onError={() => setPhoneFailed(true)}
                />
                <span className="s3-floor" aria-hidden="true" />
              </div>
            )}

            <div className="s3-review">
              <div className="s3-review-head">
                <span className="s3-play"><Play size={20} fill="currentColor" aria-hidden="true" /></span>
                <div>
                  <h3 className="s3-review-title">Watch the Review</h3>
                  <p className="s3-review-sub">See the iPhone in action.</p>
                </div>
              </div>
              <div className="s3-video glass">
                <div className="s3-video-ratio">
                  <iframe
                    src={REVIEW_EMBED}
                    title="iPhone review video"
                    loading="lazy"
                    allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    allowFullScreen
                    referrerPolicy="strict-origin-when-cross-origin"
                  />
                </div>
              </div>
              <a className="s3-yt-link" href={REVIEW_LINK} target="_blank" rel="noopener noreferrer">
                Trouble playing? Watch the review on YouTube
              </a>
            </div>
          </div>
        </motion.div>
      </div>

      <SpecDetailModal category={active} phoneUrl={PHONE_URL} verified={record?.verified ?? null} onClose={close} />
    </section>
  )
}
