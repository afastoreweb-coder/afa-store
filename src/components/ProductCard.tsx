import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  BatteryCharging, Camera, Cpu, Database, Droplet, Heart, HeartPulse, Headphones, ImageOff, Layers, Monitor, Plug, Tag, Wifi,
  type LucideIcon,
} from 'lucide-react'
import WhatsAppLogo from './WhatsAppLogo'
import { priceLabel, type Product } from '../data/products'
import { buildWhatsAppUrl, whatsappNumber } from '../lib/whatsapp'
import '../pages/IPhones.css'

interface Props {
  product: Product
  saved: boolean
  onToggleSave: () => void
  eager?: boolean
}

/** Icon for a specification, picked from its label so every category (watch, AirPods, accessory...) gets a fitting one. */
const specIcon = (label: string): LucideIcon => {
  const l = label.toLowerCase()
  if (/chip|processor|cpu/.test(l)) return Cpu
  if (/camera/.test(l)) return Camera
  if (/storage|memory|ram/.test(l)) return Database
  if (/battery/.test(l)) return BatteryCharging
  if (/water/.test(l)) return Droplet
  if (/health|ecg|heart/.test(l)) return HeartPulse
  if (/noise|audio|sound/.test(l)) return Headphones
  if (/connector|port|charging/.test(l)) return Plug
  if (/connect|wi-?fi|cellular|bluetooth/.test(l)) return Wifi
  if (/display|screen|size/.test(l)) return Monitor
  if (/type|compat|material/.test(l)) return Layers
  return Tag
}

/**
 * The one product card for every category (Mac, iPad, Apple Watch, AirPods, Accessories, Wishlist, Related products),
 * styled with the same .ip-* classes as the iPhone catalogue. Everything optional is hidden when the data is missing.
 */
export default function ProductCard({ product, saved, onToggleSave, eager }: Props) {
  const [broken, setBroken] = useState<string[]>([])
  const colours = product.colours
  const [picked, setPicked] = useState<string | null>(null)
  const active = colours.find((c) => c.name === picked) ?? colours[0]
  const image = active?.image && !broken.includes(active.image) ? active.image : null

  return (
    <article className="ip-card" aria-label={product.name}>
      <div className="ip-media">
        {image ? (
          <img
            key={image}
            className="ip-img"
            src={image}
            alt={`${product.name} in ${active?.name}`}
            loading={eager ? 'eager' : 'lazy'}
            decoding="async"
            draggable={false}
            onError={() => setBroken((b) => [...b, image])}
          />
        ) : (
          <span className="ip-img-missing">
            <ImageOff size={40} strokeWidth={1.25} aria-hidden="true" />
            Image coming soon
          </span>
        )}

        <button
          type="button"
          className={`ip-heart${saved ? ' is-saved' : ''}`}
          aria-pressed={saved}
          aria-label={saved ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`}
          onClick={onToggleSave}
        >
          <Heart size={20} aria-hidden="true" />
        </button>

        {whatsappNumber ? (
          <a
            className="ip-wa"
            href={buildWhatsAppUrl(product.name, active?.name, product.price)}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Enquire about the ${product.name} on WhatsApp`}
          >
            <WhatsAppLogo />
          </a>
        ) : (
          <button type="button" className="ip-wa" aria-disabled="true" aria-label={`Enquire about the ${product.name} on WhatsApp (link not set up yet)`}>
            <WhatsAppLogo />
          </button>
        )}
      </div>

      <div className="ip-body">
        <h2 className="ip-name">
          <Link to={product.detailPath} className="pc-link">
            {product.name}
          </Link>
          {product.isNew && <span className="ip-new">NEW</span>}
        </h2>
        <p className="ip-desc">{product.subtitle}</p>
        <p className="ip-price">{priceLabel(product)}</p>

        {colours.length > 0 && (
          <div className="ip-swatches" role="group" aria-label={`${product.name} colours`}>
            {colours.map((c) => (
              <button
                key={c.name}
                type="button"
                className={`ip-swatch${active?.name === c.name ? ' is-active' : ''}`}
                style={{ ['--sw' as string]: c.swatch }}
                aria-label={`${product.name} in ${c.name}`}
                aria-pressed={active?.name === c.name}
                title={c.name}
                onClick={() => setPicked(c.name)}
              />
            ))}
          </div>
        )}

        {product.specs.length > 0 && (
          <ul className="ip-specs" aria-label={`${product.name} key specifications`}>
            {product.specs.slice(0, 3).map((s) => {
              const Icon = specIcon(s.label)
              return (
                <li key={s.label}>
                  <Icon size={16} aria-hidden="true" />
                  {s.value}
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </article>
  )
}
