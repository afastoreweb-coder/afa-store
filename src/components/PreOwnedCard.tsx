import { Link } from 'react-router-dom'
import { ArrowRight, Heart, ImageOff } from 'lucide-react'
import { useState } from 'react'
import WhatsAppLogo from './WhatsAppLogo'
import { buildPreOwnedWhatsAppUrl, formatLkr, preOwnedPath } from '../lib/preOwned'
import type { PreOwnedProduct } from '../types/preOwned'
import '../pages/PreOwned.css'

interface Props {
  product: PreOwnedProduct
  saved: boolean
  onToggleSave: () => void
  view?: 'grid' | 'list'
  eager?: boolean
}

/** Pre-owned catalogue card. The whole card opens the phone's own page; heart, WhatsApp and arrow sit on top of that link. */
export default function PreOwnedCard({ product: p, saved, onToggleSave, view = 'grid', eager }: Props) {
  const [broken, setBroken] = useState(false)
  const image = p.images[0]
  const to = preOwnedPath(p)

  return (
    <article className={`po-card${view === 'list' ? ' po-card--list' : ''}`} aria-label={`${p.name}, pre-owned`}>
      <div className="po-media">
        <span className="po-grade">{p.physical_condition}</span>
        {p.availability !== 'in_stock' && <span className="po-status">{p.availability === 'sold' ? 'Sold' : 'Reserved'}</span>}
        {image && !broken ? (
          <img
            className="po-img"
            src={image.src}
            alt={image.alt}
            loading={eager ? 'eager' : 'lazy'}
            decoding="async"
            draggable={false}
            onError={() => setBroken(true)}
          />
        ) : (
          <span className="po-img-missing">
            <ImageOff size={36} strokeWidth={1.25} aria-hidden="true" />
            Photo coming soon
          </span>
        )}
        <button
          type="button"
          className={`po-heart${saved ? ' is-saved' : ''}`}
          aria-pressed={saved}
          aria-label={saved ? `Remove ${p.name} from wishlist` : `Add ${p.name} to wishlist`}
          onClick={onToggleSave}
        >
          <Heart size={20} aria-hidden="true" />
        </button>
        <a
          className="po-wa"
          href={buildPreOwnedWhatsAppUrl(p)}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Enquire about the pre-owned ${p.name} ${p.storage} ${p.color} on WhatsApp`}
          title="Enquire on WhatsApp"
        >
          <WhatsAppLogo />
        </a>
      </div>

      <div className="po-body">
        <h2 className="po-name">
          <Link to={to} className="po-link">
            {p.name}
          </Link>
        </h2>
        <p className="po-sub">
          <span>{p.storage}</span>
          <i aria-hidden="true" />
          <span>{p.color}</span>
        </p>
        <p className="po-price">{formatLkr(p.price_lkr)}</p>

        <div className="po-facts">
          <Link to={to} className="po-go" aria-label={`View details of the ${p.name} ${p.storage} ${p.color}`}>
            <ArrowRight size={22} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  )
}
