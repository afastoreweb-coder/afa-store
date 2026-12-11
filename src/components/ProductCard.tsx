import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Heart, ImageOff,
} from 'lucide-react'
import WhatsAppLogo from './WhatsAppLogo'
import SlideImage from './SlideImage'
import { priceLabel, type Product } from '../data/products'
import { buildWhatsAppUrl, whatsappNumber } from '../lib/whatsapp'
import '../pages/IPhones.css'

interface Props {
  product: Product
  saved: boolean
  onToggleSave: () => void
  eager?: boolean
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
  const image = [active?.image, ...(product.images ?? [])].find((src): src is string => Boolean(src) && !broken.includes(src as string)) ?? null

  return (
    <article className="ip-card" aria-label={product.name}>
      <div className="ip-media">
        <SlideImage
          className="ip-img"
          src={image}
          alt={`${product.name} in ${active?.name}`}
          index={Math.max(0, active ? colours.indexOf(active) : 0)}
          loading={eager ? 'eager' : 'lazy'}
          onBroken={(src) => setBroken((b) => (b.includes(src) ? b : [...b, src]))}
          fallback={
            <span className="ip-img-missing">
              <ImageOff size={40} strokeWidth={1.25} aria-hidden="true" />
              Image coming soon
            </span>
          }
        />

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
        {product.modelNumber && <p className="ip-desc">Model: {product.modelNumber}</p>}
        {product.subtitle && <p className="ip-desc">{product.subtitle}</p>}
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

      </div>
    </article>
  )
}
