import { Link } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowUpRight } from 'lucide-react'
import './MacIPadSection.css'

/**
 * Banner already uploaded to Supabase Storage (bucket: product-images). It is ONE 16:9 picture that
 * contains both products, headings and taglines. Each card below shows its own half of it (cropped in CSS),
 * so the row is two separate cards, exactly like the Watch + AirPods row above.
 */
const BANNER_URL =
  'https://wbfrnfpxvvrfyxmbumvu.supabase.co/storage/v1/object/public/product-images/macbook-air-m5-ipad-air-m4-banner.png'

/** Existing store routes from the navbar menu (currently "coming soon" pages). */
const MAC_PATH = '/store/mac'
const IPAD_PATH = '/store/ipad'

interface Card {
  id: 'mac' | 'ipad'
  alt: string
  to: string
  ariaLabel: string
}

const CARDS: Card[] = [
  {
    id: 'mac',
    alt: 'MacBook Air 13-inch M5. Powerfully light. M5 inside.',
    to: MAC_PATH,
    ariaLabel: 'MacBook Air M5: view MacBook',
  },
  {
    id: 'ipad',
    alt: 'iPad Air 13-inch M4. More space. More possibilities.',
    to: IPAD_PATH,
    ariaLabel: 'iPad Air M4: view iPad',
  },
]

export default function MacIPadSection() {
  const reduced = useReducedMotion() ?? false

  return (
    <section className="mi-section" aria-label="MacBook Air M5 and iPad Air M4">
      <div className="mi-grid">
        {CARDS.map((c, i) => (
          <motion.article
            key={c.id}
            className={`mi-card mi-card--${c.id} banner-card`}
            initial={reduced ? false : { opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.7, ease: 'easeOut', delay: i * 0.08 }}
          >
            <img
              className="mi-img"
              src={BANNER_URL}
              alt={c.alt}
              loading="lazy"
              decoding="async"
              draggable={false}
            />

            <Link to={c.to} className="banner-link" aria-label={c.ariaLabel}>
              <span className="banner-arrow" aria-hidden="true">
                <ArrowUpRight size={18} />
              </span>
            </Link>
          </motion.article>
        ))}
      </div>
    </section>
  )
}
