import { Link } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowUpRight } from 'lucide-react'
import './WatchAirPodsSection.css'

/** Same Apple mark as the navbar logo, drawn inline so it always renders sharply. */
function AppleMark() {
  return (
    <svg className="wa-apple" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701" />
    </svg>
  )
}

interface Product {
  id: string
  name: string
  accent: string
  tagline: string
  image: string
  width: number
  height: number
  alt: string
  to: string
  ariaLabel: string
}

/*
  Product renders live in /public/products (served from the site root).
  To host them in Supabase Storage instead, upload the two files to your bucket and swap the
  `image` values below for the public URLs.
*/
const PRODUCTS: Product[] = [
  {
    id: 'watch',
    name: 'Watch',
    accent: 'Series 12',
    tagline: 'A healthier day, at a glance.',
    image: '/products/apple-watch-series-12.png',
    width: 810,
    height: 470,
    alt: 'Three Apple Watch Series 12 models showing a heart rate screen, a clock face and activity rings',
    to: '/store/apple-watch',
    ariaLabel: 'Apple Watch Series 12: view Apple Watch',
  },
  {
    id: 'airpods',
    name: 'AirPods',
    accent: '5',
    tagline: 'Hear more. Feel everything.',
    image: '/products/airpods-5.png',
    width: 760,
    height: 432,
    alt: 'AirPods 5 in their open charging case with two earbuds beside it',
    to: '/store/airpods',
    ariaLabel: 'AirPods 5: view AirPods',
  },
]

export default function WatchAirPodsSection() {
  const reduced = useReducedMotion() ?? false

  return (
    <section className="wa-section" aria-label="Apple Watch Series 12 and AirPods 5">
      <div className="wa-grid">
        {PRODUCTS.map((p, i) => (
          <motion.article
            key={p.id}
            className={`wa-card wa-card--${p.id} banner-card`}
            initial={reduced ? false : { opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.7, ease: 'easeOut', delay: i * 0.08 }}
          >
            <header className="wa-head">
              <h2 className="wa-title">
                <AppleMark />
                <span className="wa-name">{p.name}</span>
                <span className="wa-accent">{p.accent}</span>
              </h2>
              <p className="wa-tagline">{p.tagline}</p>
            </header>

            <div className="wa-media">
              <img
                className="wa-img"
                src={p.image}
                width={p.width}
                height={p.height}
                alt={p.alt}
                loading="lazy"
                decoding="async"
                draggable={false}
              />
            </div>

            <Link to={p.to} className="banner-link" aria-label={p.ariaLabel}>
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
