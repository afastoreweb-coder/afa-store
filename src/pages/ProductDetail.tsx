import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Heart, MessageCircle } from 'lucide-react'
import ProductGrid from '../components/ProductGrid'
import { EMBLEM_512 } from '../components/Logo'
import { useAuth } from '../context/AuthContext'
import { useCatalogue } from '../data/CatalogueContext'
import { CATEGORY_LINK, hasConfirmedPrice, PRICE_SOON, relatedProducts, type Product } from '../data/products'
import { formatPrice } from '../data/iphones'
import { rememberWishlistIntent, useWishlist } from '../lib/wishlist'
import { buildWhatsAppUrl, whatsappNumber } from '../lib/whatsapp'

/** Generic product page for every iPhone / Mac that has no dedicated page. Only shows data the shop has supplied. */
export default function ProductDetail({ product }: { product: Product }) {
  const { user } = useAuth()
  const { allProducts } = useCatalogue()
  const navigate = useNavigate()
  const { ids, toggle } = useWishlist(user?.id ?? null)
  const colours = product.colours
  const [colour, setColour] = useState(colours[0]?.name ?? '')
  const [broken, setBroken] = useState<string[]>([])

  useEffect(() => {
    setColour(product.colours[0]?.name ?? '')
    setBroken([])
    window.scrollTo(0, 0)
  }, [product])

  const active = colours.find((c) => c.name === colour)
  const image = active?.image && !broken.includes(active.image) ? active.image : null
  const saved = ids.includes(product.id)
  const related = relatedProducts(product, allProducts)

  const save = () => {
    if (!user) {
      rememberWishlistIntent(product.id, product.detailPath)
      navigate('/login')
      return
    }
    toggle(product.id)
  }

  return (
    <main className="pd-page">
      <nav className="pd-crumbs" aria-label="Breadcrumb">
        <Link to="/">Home</Link>
        <span aria-hidden="true">/</span>
        <Link to={CATEGORY_LINK[product.kind].to}>{CATEGORY_LINK[product.kind].label}</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">{product.name}</span>
      </nav>

      <div className="pd-layout">
        <div className="pd-gallery">
          {image ? (
            <img
              key={image}
              className="pd-img"
              src={image}
              alt={`${product.name} in ${active?.name}`}
              decoding="async"
              draggable={false}
              onError={() => setBroken((b) => [...b, image])}
            />
          ) : (
            <div className="pd-placeholder">
              <img src={EMBLEM_512} width={240} height={225} alt="" decoding="async" draggable={false} />
              <span>Image coming soon</span>
            </div>
          )}
        </div>

        <div className="pd-info">
          <h1>{product.name}</h1>
          <p className="pd-sub">{product.subtitle}</p>
          <p className="pd-price">{hasConfirmedPrice(product) ? `From ${formatPrice(product.price)}` : PRICE_SOON}</p>

          {colours.length > 0 && (
            <fieldset className="pd-group">
              <legend>Colour: {active?.name}</legend>
              <div className="pd-swatches">
                {colours.map((c) => (
                  <button
                    key={c.name}
                    type="button"
                    className={`pc-swatch pd-swatch${colour === c.name ? ' is-active' : ''}`}
                    style={{ ['--sw' as string]: c.swatch }}
                    aria-label={c.name}
                    aria-pressed={colour === c.name}
                    title={c.name}
                    onClick={() => setColour(c.name)}
                  />
                ))}
              </div>
            </fieldset>
          )}

          <p className="pd-avail">Availability: confirm on WhatsApp</p>

          <div className="pd-actions">
            {whatsappNumber ? (
              <a
                className="primary-btn"
                href={buildWhatsAppUrl(product.name, active?.name, product.price)}
                target="_blank"
                rel="noopener noreferrer"
              >
                <MessageCircle size={18} aria-hidden="true" /> Order on WhatsApp
              </a>
            ) : (
              <button type="button" className="primary-btn" aria-disabled="true" title="WhatsApp number not set up yet">
                <MessageCircle size={18} aria-hidden="true" /> Order on WhatsApp
              </button>
            )}
            <button
              type="button"
              className={`secondary-btn pd-save${saved ? ' is-saved' : ''}`}
              aria-pressed={saved}
              onClick={save}
            >
              <Heart size={18} aria-hidden="true" /> {saved ? 'Saved' : 'Save to wishlist'}
            </button>
          </div>

          <h2 className="pd-h2">Specifications</h2>
          <dl className="pd-specs">
            {product.specs.map((s) => (
              <div key={s.label}>
                <dt>{s.label}</dt>
                <dd>{s.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      {related.length > 0 && (
        <section className="pd-related" aria-label="Related products">
          <h2 className="pd-h2">Related products</h2>
          <ProductGrid products={related} returnTo={product.detailPath} />
        </section>
      )}
    </main>
  )
}
