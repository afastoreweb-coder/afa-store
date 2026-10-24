import { Headset, MessageCircle, ShieldCheck, Truck, type LucideIcon } from 'lucide-react'
import { TRUST_ITEMS } from '../data/siteConfig'

const TRUST_ICONS: Record<(typeof TRUST_ITEMS)[number]['id'], LucideIcon> = {
  authentic: ShieldCheck,
  delivery: Truck,
  support: Headset,
  whatsapp: MessageCircle,
}

export function TrustStrip() {
  return (
    <section className="home-block" aria-label="Why shop with AFA iPhone Store">
      <ul className="trust-grid">
        {TRUST_ITEMS.map((t) => {
          const Icon = TRUST_ICONS[t.id]
          return (
            <li key={t.id} className="trust-item">
              <span className="trust-icon" aria-hidden="true">
                <Icon size={22} strokeWidth={1.6} />
              </span>
              <strong>{t.title}</strong>
              <span>{t.text}</span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
