import { CircleCheck, Headset, MessageCircle, ShieldCheck, type LucideIcon } from 'lucide-react'
import './HomeAnnouncementMarquee.css'

interface MarqueeItem {
  id: string
  label: string
  Icon: LucideIcon
}

// Order is intentional: shield, chat bubble, headset, circle check.
const ITEMS: MarqueeItem[] = [
  { id: 'genuine', label: 'Genuine Products', Icon: ShieldCheck },
  { id: 'whatsapp', label: 'Order on WhatsApp', Icon: MessageCircle },
  { id: 'support', label: 'Customer Support', Icon: Headset },
  { id: 'warranty', label: 'Warranty & Support', Icon: CircleCheck },
]

function Group({ hidden = false }: { hidden?: boolean }) {
  return (
    <ul className="home-marquee__group" aria-hidden={hidden || undefined}>
      {ITEMS.map(({ id, label, Icon }) => (
        <li key={id} className="home-marquee__item">
          <Icon className="home-marquee__icon" strokeWidth={2} aria-hidden="true" />
          <span>{label}</span>
        </li>
      ))}
    </ul>
  )
}

/**
 * Infinite right-to-left announcement strip.
 * Two identical groups, each at least as wide as the strip; the track moves by exactly one group
 * width (-50%), so the loop restarts with no jump or gap. Pauses on hover / keyboard focus.
 */
export default function HomeAnnouncementMarquee() {
  return (
    <div className="home-marquee" role="region" aria-label="Why shop with AFA iPhone Store" tabIndex={0}>
      <div className="home-marquee__track">
        <Group />
        <Group hidden />
      </div>
    </div>
  )
}
