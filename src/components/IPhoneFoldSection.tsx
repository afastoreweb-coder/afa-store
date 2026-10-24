import { Link } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'
import { motion, useReducedMotion } from 'framer-motion'
import './IPhoneFoldSection.css'

/** Original iPhone Fold poster, hosted in Supabase Storage. Shown as ONE complete, unchanged image. */
const POSTER_URL =
  'https://wbfrnfpxvvrfyxmbumvu.supabase.co/storage/v1/object/public/product-images/iphone-fold-hero-poster.png'

/** Natural size of the poster (3:2). Lets the browser reserve its height before it loads. */
const POSTER_WIDTH = 1536
const POSTER_HEIGHT = 1024

/** Destination of the whole banner. */
const IPHONE_FOLD_PATH = '/iphone-fold'

export default function IPhoneFoldSection() {
  const reduced = useReducedMotion() ?? false

  return (
    <section className="iphone-fold-section" aria-label="iPhone Fold">
      {/* Opacity-only entrance: it never changes the poster's size or position. */}
      <motion.div
        className="iphone-fold-frame banner-card"
        initial={reduced ? false : { opacity: 0 }}
        whileInView={{ opacity: 1 }}
        viewport={{ once: true, amount: 0.15 }}
        transition={{ duration: 0.9, ease: 'easeOut' }}
      >
        <img
          className="iphone-fold-poster"
          src={POSTER_URL}
          width={POSTER_WIDTH}
          height={POSTER_HEIGHT}
          alt="iPhone Fold: rear view, unfolded display and cover display, with specifications"
          decoding="async"
          draggable={false}
        />

        {/* The whole poster is one link. The poster already carries its own heading and text. */}
        <Link to={IPHONE_FOLD_PATH} className="banner-link" aria-label="iPhone Fold: view the iPhone Fold">
          <span className="banner-arrow" aria-hidden="true">
            <ArrowUpRight size={18} />
          </span>
        </Link>
      </motion.div>
    </section>
  )
}
