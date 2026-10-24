import { Link } from 'react-router-dom'
import { ShieldCheck, Smartphone, Truck, Lock, type LucideIcon } from 'lucide-react'

interface Feature {
  icon: LucideIcon
  title: string
  text: string
  /** Only the first card has an existing route; the others are informational. */
  to?: string
}

const FEATURES: Feature[] = [
  { icon: Smartphone, title: 'Latest iPhones', text: 'Explore the newest lineup.', to: '/iphones' },
  { icon: ShieldCheck, title: 'Genuine Products', text: '100% authentic devices.' },
  { icon: Lock, title: 'Secure Shopping', text: 'Safe and reliable.' },
  { icon: Truck, title: 'Islandwide Delivery', text: 'Fast and reliable.' },
]

export default function FeatureCards() {
  return (
    <section className="features" aria-label="Why shop with AFA iPhone Store">
      <ul className="features-grid">
        {FEATURES.map(({ icon: Icon, title, text, to }) => {
          const body = (
            <>
              <span className="feature-icon" aria-hidden="true">
                <Icon size={22} strokeWidth={1.6} />
              </span>
              <span className="feature-copy">
                <strong>{title}</strong>
                <span>{text}</span>
              </span>
            </>
          )
          return (
            <li key={title}>
              {to ? (
                <Link to={to} className="feature-card is-link">{body}</Link>
              ) : (
                <div className="feature-card">{body}</div>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
