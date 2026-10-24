
import { type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { motion, useReducedMotion, type Variants } from 'framer-motion'
import { ArrowUpRight } from 'lucide-react'
import { IPHONE_18_PRO_MAX_PATH } from '../data/routes'
import { warmUpIPhoneVideo } from '../data/media'
import { textIn } from '../lib/textMotion'
import './PromoSection.css'

/**
 * Original iPhone promotional image hosted in Supabase Storage.
 * Keep this as a plain URL, not a Markdown link.
 */
const PROMO_IMAGE_URL ='https://wbfrnfpxvvrfyxmbumvu.supabase.co/storage/v1/object/public/product-images/iphone-feature-banner.png'
/** The Learn more button opens the dedicated iPhone 18 Pro Max video page. */
const PROMO_LINK = IPHONE_18_PRO_MAX_PATH

const EASE: [number, number, number, number] = [
  0.22, 0.8, 0.2, 1,
]

const container: Variants = {
  hidden: {},
  show: {
    transition: {
      staggerChildren: 0.12,
      delayChildren: 0.15,
    },
  },
}

const line: Variants = {
  hidden: { y: '110%', opacity: 0 },
  show: {
    y: 0,
    opacity: 1,
    transition: {
      duration: 0.8,
      ease: EASE,
    },
  },
}

export default function PromoSection() {
  const reduced = useReducedMotion() ?? false

  const artStyle = {
    '--promo-src': `url("${PROMO_IMAGE_URL}")`,
  } as CSSProperties

  return (
    <section
      className="promo"
      aria-labelledby="promo-title"
      style={artStyle}
    >
      {/* Supabase-hosted promotional artwork */}
      <motion.div
        className="promo-bg"
        role="img"
        aria-label="Two iPhone-style phones in purple and blue beside a moon"
        initial={reduced ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{
          duration: 1.4,
          ease: 'easeOut',
        }}
      />

      {/* Promotional text */}
      <motion.div
        className="promo-copy"
        variants={container}
        initial={reduced ? false : 'hidden'}
        whileInView="show"
        viewport={{
          once: true,
          amount: 0.35,
        }}
      >
        <h2
          id="promo-title"
          className="promo-title"
        >
          <span className="promo-line">
            <motion.span variants={line}>
              iPhone 18
            </motion.span>
          </span>

          <span className="promo-line">
            <motion.span variants={line}>
              Pro Max
            </motion.span>
          </span>
        </h2>

        <motion.p
          className="promo-desc"
          variants={textIn}
        >
          Experience next-level performance, advanced
          camera technology, and a premium design crafted
          for those who want more from their iPhone.
        </motion.p>

      </motion.div>

      {/* The whole banner is one link: no separate button, so nothing interactive is nested inside it. */}
      <Link
        to={PROMO_LINK}
        className="banner-link"
        aria-label="iPhone 18 Pro Max: view the iPhone 18 Pro Max"
        onPointerEnter={warmUpIPhoneVideo}
        onFocus={warmUpIPhoneVideo}
        onTouchStart={warmUpIPhoneVideo}
      >
        <span className="banner-arrow" aria-hidden="true">
          <ArrowUpRight size={18} />
        </span>
      </Link>
    </section>
  )
}
