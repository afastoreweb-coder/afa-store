import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Heart, MessageCircle } from 'lucide-react'
import { EMBLEM_192 } from './Logo'
import { priceLabel, type Product } from '../data/products'
import { buildWhatsAppUrl, whatsappNumber } from '../lib/whatsapp'

interface Props {
  product: Product
  saved: boolean
  onToggleSave: () => void
  eager?: boolean
}

/** Shared product card (Mac page, All products, Home, Wishlist, Related products). The whole card opens the product page. */
export default function ProductCard({ product, saved, onToggleSave, eager }: Props) {
  const [broken, setBroken] = useState<string[]>([])
  const colours = product.colours.filter((c) => c.image && !broken.includes(c.image))
  const [picked, setPicked] = useState<string | null>(null)
  const active = colours.find((c) => c.name === picked) ?? colours[0]

  return (
    <article className="pc-card" aria-label={product.name}>
      <div className="pc-media">
        {active?.image ? (
          <img
            key={active.image}
            className="pc-img"
            src={active.image}
            alt={`${product.name} in ${active.name}`}
            loading={eager ? 'eager' : 'lazy'}
            decoding="async"
            draggable={false}
            onError={() => setBroken((b) => [...b, active.image as string])}
          />
        ) : (
          <div className="pc-placeholder">
            <img src={EMBLEM_192} width={96} height={90} alt="" decoding="async" draggable={false} />
            <span>Image coming soon</span>
          </div>
        )}

        <button
          type="button"
          className={`pc-heart${saved ? ' is-saved' : ''}`}
          aria-pressed={saved}
          aria-label={saved ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`}
          onClick={onToggleSave}
        >
          <Heart size={20} aria-hidden="true" />
        </button>

        {whatsappNumber && (
          <a
            className="pc-wa"
            href={buildWhatsAppUrl(product.name, active?.name, product.price)}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Enquire about the ${product.name} on WhatsApp`}
          >
            <MessageCircle size={20} aria-hidden="true" />
          </a>
        )}
      </div>

      <div className="pc-body">
        <h3 className="pc-name">
          <Link to={product.detailPath} className="pc-link">
            {product.name}
          </Link>
          {product.isNew && <span className="pc-new">New</span>}
        </h3>
        <p className="pc-sub">{product.subtitle}</p>
        <p className="pc-price">{priceLabel(product)}</p>

        {colours.length > 0 && (
          <div className="pc-swatches" role="group" aria-label={`${product.name} colours`}>
            {colours.map((c) => (
              <button
                key={c.name}
                type="button"
                className={`pc-swatch${active?.name === c.name ? ' is-active' : ''}`}
                style={{ ['--sw' as string]: c.swatch }}
                aria-label={`${product.name} in ${c.name}`}
                aria-pressed={active?.name === c.name}
                title={c.name}
                onClick={() => setPicked(c.name)}
              />
            ))}
          </div>
        )}

        <ul className="pc-specs" aria-label={`${product.name} key specifications`}>
          {product.specs.slice(0, 3).map((s) => (
            <li key={s.label}>{s.value}</li>
          ))}
        </ul>
      </div>
    </article>
  )
}
