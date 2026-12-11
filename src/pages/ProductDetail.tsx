import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Cpu, FileText, Heart, ImageOff, MessageCircle } from 'lucide-react'
import ProductGrid from '../components/ProductGrid'
import SlideImage from '../components/SlideImage'
import { useAuth } from '../context/AuthContext'
import { useCatalogue } from '../data/CatalogueContext'
import { CATEGORY_LINK, hasConfirmedPrice, PRICE_SOON, relatedProducts, type Product } from '../data/products'
import { formatPrice } from '../data/iphones'
import { detailHighlights, detailSpecList, galleryImages, specColumns, specIcon } from '../lib/productDetail'
import { rememberWishlistIntent, useWishlist } from '../lib/wishlist'
import { useProductAvailability } from '../lib/useProductAvailability'
import { buildWhatsAppUrl, whatsappNumber } from '../lib/whatsapp'

/**
 * One product page for every category (iPhone, Mac, iPad, Apple Watch, AirPods, Accessories). Only shows data the shop has supplied:
 * every block (thumbnails, highlights, description, each specification) disappears when its data is empty.
 */
export default function ProductDetail({ product }: { product: Product }) {
  const { user } = useAuth()
  const { allProducts } = useCatalogue()
  const navigate = useNavigate()
  const { ids, toggle } = useWishlist(user?.id ?? null)
  const colours = product.colours
  const [colour, setColour] = useState(colours[0]?.name ?? '')
  const [picked, setPicked] = useState<string | null>(null)
  const [broken, setBroken] = useState<string[]>([])

  useEffect(() => {
    setColour(product.colours[0]?.name ?? '')
    setPicked(null)
    setBroken([])
    window.scrollTo(0, 0)
  }, [product])

  const active = colours.find((c) => c.name === colour)
  const gallery = useMemo(() => galleryImages(product).filter((src) => !broken.includes(src)), [product, broken])
  // A thumbnail the visitor chose, then the colour's image, then the product's other stored images (failed ones are skipped).
  const image = (picked && gallery.includes(picked) ? picked : null) ?? (active?.image && !broken.includes(active.image) ? active.image : null) ?? gallery[0] ?? null
  const saved = ids.includes(product.id)
  const availability = useProductAvailability(product.id, colour)
  const outOfStock = availability === 'out_of_stock'
  const related = relatedProducts(product, allProducts)

  const specs = useMemo(() => detailSpecList(product), [product])
  const highlights = useMemo(() => detailHighlights(product, specs), [product, specs])
  const description = product.description?.trim() ?? ''
  const columns = specColumns(specs.length)

  const markBroken = (src: string) => setBroken((b) => (b.includes(src) ? b : [...b, src]))
  const chooseColour = (name: string) => {
    setColour(name)
    setPicked(null)
  }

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

      <div className={`pd-layout${highlights.length ? '' : ' pd-layout--no-hl'}`}>
        <div className="pd-media">
          {gallery.length > 1 && (
            <div className="pd-thumbs" role="group" aria-label="Product images">
              <div className="pd-thumbs-scroll">
                {gallery.map((src, i) => (
                  <button
                    key={src}
                    type="button"
                    className={`pd-thumb${src === image ? ' is-active' : ''}`}
                    aria-label={`Show image ${i + 1} of ${gallery.length}`}
                    aria-pressed={src === image}
                    onClick={() => setPicked(src)}
                  >
                    <img src={src} alt="" loading="lazy" decoding="async" draggable={false} onError={() => markBroken(src)} />
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="pd-gallery">
            <SlideImage
              className="pd-img"
              src={image}
              alt={`${product.name}${active?.name && active.name !== 'Default' ? ` in ${active.name}` : ''}`}
              index={Math.max(0, image ? gallery.indexOf(image) : 0)}
              groupKey={product.id}
              onBroken={markBroken}
              fallback={
                <div className="pd-placeholder">
                  <ImageOff aria-hidden="true" />
                  <span>Image coming soon</span>
                </div>
              }
            />
          </div>
        </div>

        <div className="pd-info">
          <p className="pd-eyebrow">
            <span>{[CATEGORY_LINK[product.kind].label, product.family !== product.kind ? product.family : ''].filter(Boolean).join(' · ')}</span>
            {product.isNew && <span className="pc-new">New</span>}
          </p>
          <h1>{product.name}</h1>
          {product.modelNumber && <p className="pd-sub pd-sub--small">Model number: {product.modelNumber}</p>}
          {product.subtitle && <p className="pd-sub">{product.subtitle}</p>}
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
                    onClick={() => chooseColour(c.name)}
                  />
                ))}
              </div>
            </fieldset>
          )}
        </div>

        {highlights.length > 0 && (
          <aside className="pd-hl-col" aria-label="Product highlights">
            <ul className="pd-highlights">
              {highlights.map((h) => (
                <li key={`${h.title}|${h.text ?? ''}`}>
                  <span className="pd-hl-icon" aria-hidden="true"><h.icon size={26} strokeWidth={1.5} /></span>
                  <div>
                    <strong>{h.title}</strong>
                    {h.text && <span>{h.text}</span>}
                  </div>
                </li>
              ))}
            </ul>
          </aside>
        )}

        <div className="pd-buy">
          {availability === 'in_stock' || outOfStock ? (
            <p className={`pd-avail ${outOfStock ? 'pd-avail--out' : 'pd-avail--in'}`} role="status">{outOfStock ? 'Out of Stock' : 'In Stock'}</p>
          ) : availability === 'checking' ? (
            <p className="pd-avail pd-avail--checking" role="status">Checking availability…</p>
          ) : (
            <p className="pd-avail">Availability: confirm on WhatsApp</p>
          )}
          {outOfStock && <p className="pd-avail-note">This product is currently unavailable, so it can't be ordered right now.</p>}

          <div className="pd-actions">
            {outOfStock ? (
              <button type="button" className="primary-btn" aria-disabled="true" disabled title="This product is currently out of stock">
                <MessageCircle size={18} aria-hidden="true" /> Out of Stock
              </button>
            ) : whatsappNumber ? (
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
        </div>
      </div>

      {(description || specs.length > 0) && (
        <div className={`pd-details${description && specs.length > 0 ? '' : ' pd-details--single'}`}>
          {description && (
            <section className="pd-card pd-description" aria-labelledby="pd-desc-title">
              <h2 id="pd-desc-title" className="pd-card-title"><FileText size={28} strokeWidth={1.5} aria-hidden="true" /> Description</h2>
              <p>{description}</p>
            </section>
          )}

          {specs.length > 0 && (
            <section className="pd-card pd-specs-card" aria-labelledby="pd-specs-title">
              <h2 id="pd-specs-title" className="pd-card-title"><Cpu size={28} strokeWidth={1.5} aria-hidden="true" /> Specifications</h2>
              <div className="pd-spec-clip">
                <ul className="pd-spec-grid" style={{ ['--cols' as string]: columns }}>
                  {specs.map((s) => {
                    const Icon = specIcon(s.label, product.kind)
                    return (
                      <li key={s.label} className="pd-spec">
                        <Icon className="pd-spec-icon" size={32} strokeWidth={1.4} aria-hidden="true" />
                        <div>
                          <span className="pd-spec-label">{s.label}</span>
                          <span className="pd-spec-value">{s.value}</span>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              </div>
            </section>
          )}
        </div>
      )}

      {related.length > 0 && (
        <section className="pd-related" aria-label="Related products">
          <h2 className="pd-h2">Related products</h2>
          <ProductGrid products={related} returnTo={product.detailPath} />
        </section>
      )}
    </main>
  )
}
