import { Headset, ShieldCheck, Truck, Wallet, type LucideIcon } from 'lucide-react'
import './HomeTrustStrip.css'

const ITEMS: { Icon: LucideIcon; title: string; text: string }[] = [
  { Icon: ShieldCheck, title: 'Genuine Apple Products', text: '100% authentic' },
  { Icon: Truck, title: 'Islandwide Delivery', text: 'Fast and secure' },
  { Icon: Wallet, title: 'Flexible Payments', text: 'Easy options' },
  { Icon: Headset, title: 'Expert Support', text: 'Always here to help' },
]

export default function HomeTrustStrip() {
  return (
    <section className="hts" aria-label="Why shop with AFA Store">
      <ul className="hts__list">
        {ITEMS.map(({ Icon, title, text }) => (
          <li key={title} className="hts__item">
            <Icon className="hts__icon" aria-hidden="true" strokeWidth={1.6} />
            <strong>{title}</strong>
            <span>{text}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}
