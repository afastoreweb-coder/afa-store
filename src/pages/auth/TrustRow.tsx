import { Headset, ShieldCheck, Truck } from 'lucide-react'
import { TRUST_ITEMS } from '../../data/siteConfig'

const ICONS = { authentic: ShieldCheck, delivery: Truck, support: Headset } as const

/** Reuses the store's existing, owner-approved trust wording (no new promises are made on the login page). */
export default function TrustRow() {
  const items = TRUST_ITEMS.filter((t) => t.id in ICONS)
  return (
    <ul className="afa-trust" aria-label="Why shop with AFA iPhone Store">
      {items.map((t) => {
        const Icon = ICONS[t.id as keyof typeof ICONS]
        return (
          <li key={t.id}>
            <Icon size={22} strokeWidth={1.5} aria-hidden="true" />
            <strong>{t.title}</strong>
            <span>{t.text}</span>
          </li>
        )
      })}
    </ul>
  )
}
