import { useMemo, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Camera, ChevronDown, Cpu, Heart, LayoutGrid, List, Search, Smartphone } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useCatalogue } from '../data/CatalogueContext'
import {
  ENQUIRY_LABEL,
  ENQUIRY_RANGE_ID,
  formatPrice,
  priceRanges,
  productImageUrl,
  typeLabels,
  type ColourFamily,
  type IPhoneModel,
} from '../data/iphones'
import { filterAndSort, hasPrice, type SortKey } from '../lib/catalogueFilter'
import { rememberWishlistIntent, useWishlist } from '../lib/wishlist'
import { buildWhatsAppUrl, whatsappNumber } from '../lib/whatsapp'
import './IPhones.css'

type ViewMode = 'grid' | 'list'

/** WhatsApp logo (brand green), drawn inline because the icon library has no brand logos. */
function WhatsAppLogo() {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="#25D366" aria-hidden="true">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
    </svg>
  )
}

/* ---------- one filter box (label above, native select below) ---------- */
function Filter({
  label,
  value,
  onChange,
  children,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  children: ReactNode
}) {
  return (
    <label className="ip-filter">
      <span className="ip-filter-label">{label}</span>
      <span className="ip-select-wrap">
        <select className="ip-select" value={value} onChange={(e) => onChange(e.target.value)}>
          {children}
        </select>
        <ChevronDown size={16} aria-hidden="true" />
      </span>
    </label>
  )
}

/* ---------- one product card ---------- */
function ProductCard({
  model,
  eager,
  colourFilter,
  saved,
  onToggleSave,
}: {
  model: IPhoneModel
  eager: boolean
  colourFilter: ColourFamily | ''
  saved: boolean
  onToggleSave: () => void
}) {
  // Only colours whose picture really loads are offered (a broken file is dropped from the swatches).
  const [broken, setBroken] = useState<string[]>([])
  const colours = model.colours.filter((c) => !broken.includes(c.file))
  const [picked, setPicked] = useState<string | null>(null)

  // On first load the model's default colour is shown; an active Colour filter prefers a matching colour.
 const defaultColour = colours.find((c) => c.name === model.defaultColour)

const matching = colourFilter
  ? colours.filter((c) => c.family === colourFilter)
  : []

const filtered = matching.find((c) => c === defaultColour) ?? matching[0]

const pickedColour = colours.find((c) => c.file === picked)

const active = colourFilter
  ? matching.find((c) => c === pickedColour) ?? filtered ?? defaultColour ?? colours[0]
  : pickedColour ?? defaultColour ?? colours[0]
  
  return (
    <article className="ip-card" aria-label={model.name}>
      <div className="ip-media">
        {active ? (
          <img
            key={active.file}
            className="ip-img"
            src={productImageUrl(active.file)}
            alt={`${model.name} in ${active.name}`}
            loading={eager ? 'eager' : 'lazy'}
            decoding="async"
            draggable={false}
            onError={() => setBroken((b) => (b.includes(active.file) ? b : [...b, active.file]))}
          />
        ) : (
          <span className="ip-img-missing">Image unavailable</span>
        )}

        <button
          type="button"
          className={`ip-heart${saved ? ' is-saved' : ''}`}
          aria-pressed={saved}
          aria-label={saved ? `Remove ${model.name} from wishlist` : `Add ${model.name} to wishlist`}
          onClick={onToggleSave}
        >
          <Heart size={20} aria-hidden="true" />
        </button>

        {/* WhatsApp enquiry for this phone and the colour shown. Not linked until VITE_WHATSAPP_NUMBER is set (see lib/whatsapp.ts). */}
        {whatsappNumber ? (
          <a
            className="ip-wa"
            href={buildWhatsAppUrl(model.name, active?.name, model.price)}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Enquire about the ${model.name} on WhatsApp`}
            title="Enquire about this iPhone on WhatsApp"
          >
            <WhatsAppLogo />
          </a>
        ) : (
          <button
            type="button"
            className="ip-wa"
            aria-disabled="true"
            aria-label={`Enquire about the ${model.name} on WhatsApp (link not set up yet)`}
            title="Enquire about this iPhone on WhatsApp"
          >
            <WhatsAppLogo />
          </button>
        )}
      </div>

      <div className="ip-body">
        <h2 className="ip-name">
          <Link to={model.detailPath} className="pc-link">
            {model.name}
          </Link>
          {model.isNew && <span className="ip-new">NEW</span>}
        </h2>
        <p className="ip-desc">{model.headline}</p>
        <p className="ip-price">{hasPrice(model) ? `From ${formatPrice(model.price)}` : ENQUIRY_LABEL}</p>

        {colours.length > 0 && (
          <div className="ip-swatches" role="group" aria-label={`${model.name} colours`}>
            {colours.map((c) => (
              <button
                key={c.file}
                type="button"
                className={`ip-swatch${active?.file === c.file ? ' is-active' : ''}`}
                style={{ ['--sw' as string]: c.swatch }}
                aria-label={`${model.name} in ${c.name}`}
                aria-pressed={active?.file === c.file}
                title={c.name}
                onClick={() => setPicked(c.file)}
              />
            ))}
          </div>
        )}

        <ul className="ip-specs" aria-label={`${model.name} key specifications`}>
          <li>
            <Smartphone size={16} aria-hidden="true" />
            {model.display}
          </li>
          <li>
            <Cpu size={16} aria-hidden="true" />
            {model.chip}
          </li>
          <li>
            <Camera size={16} aria-hidden="true" />
            {model.camera}
          </li>
        </ul>
      </div>
    </article>
  )
}

export default function IPhones() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const { iphoneModels, status } = useCatalogue()
  const { ids: savedIds, toggle } = useWishlist(user?.id ?? null)

  // Filter choices come from the models that actually exist, so they follow the data (and are empty when there is none).
  const years = useMemo(() => Array.from(new Set(iphoneModels.map((m) => m.year))).sort((a, b) => b - a), [iphoneModels])
  const typeOptions = useMemo(
  () => [...new Set(iphoneModels.map((model) => model.type))].sort(),
  [iphoneModels],
)
const colourOptions = useMemo(
  () => [...new Set(
    iphoneModels.flatMap((model) =>
      model.colours.map((colour) => colour.family)
    )
  )].sort(),
  [iphoneModels],
)
  const unpricedCount = useMemo(() => iphoneModels.filter((m) => !hasPrice(m)).length, [iphoneModels])

  const [query, setQuery] = useState('')
  const [year, setYear] = useState('')
  const [type, setType] = useState('')
  const [price, setPrice] = useState('')
  const [colour, setColour] = useState<ColourFamily | ''>('')
  const [sort, setSort] = useState<SortKey>('newest')
  const [view, setView] = useState<ViewMode>('grid')

  const visible = useMemo(
    () => filterAndSort({ query, year, type, price, colour, sort }, iphoneModels),
    [query, year, type, price, colour, sort, iphoneModels],
  )

  const filtersActive = Boolean(query || year || type || price || colour)
  const clearAll = () => {
    setQuery('')
    setYear('')
    setType('')
    setPrice('')
    setColour('')
  }

  // Guests are sent to the existing login page and come back here; the save is finished after sign-in.
  const onSave = (id: string) => {
    if (!user) {
      rememberWishlistIntent(id, '/iphones')
      navigate('/login')
      return
    }
    toggle(id)
  }

  const header = (
    <header className="cat-head ip-head">
      <h1>iPhones</h1>
      <p>Choose from the latest and previous generations. Filter by model, colour or price and order on WhatsApp.</p>
    </header>
  )

  // Shown in the product area when there are no iPhones at all (nothing configured yet, still loading, or the load failed).
  // The toolbar below is NOT hidden in that case; only the product area changes.
  const emptyMessage =
    status === 'loading'
      ? 'Loading iPhones…'
      : status === 'error'
        ? 'We could not load the iPhones right now. Please try again later.'
        : 'iPhones are coming soon. Check back later or message us on WhatsApp.'

  return (
    <main className="ip-page">
      {header}

      <div className="ip-toolbar">
        <label className="ip-search">
          <Search size={18} aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search iPhone model, colour or feature..."
            aria-label="Search iPhone model, colour or feature"
          />
        </label>

        <Filter label="Year" value={year} onChange={setYear}>
          <option value="">All Years</option>
          {years.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </Filter>
        <Filter label="Model Type" value={type} onChange={setType}>
          <option value="">All Models</option>
          {typeOptions.map((t) => (
            <option key={t} value={t}>
              {typeLabels[t]}
            </option>
          ))}
        </Filter>
        <Filter label="Price Range" value={price} onChange={setPrice}>
          <option value="">All Prices</option>
          {priceRanges.map((r) => (
            <option key={r.id} value={r.id}>
              {r.label}
            </option>
          ))}
          {unpricedCount > 0 && <option value={ENQUIRY_RANGE_ID}>{ENQUIRY_LABEL}</option>}
        </Filter>
        <Filter label="Colour" value={colour} onChange={(v) => setColour(v as ColourFamily | '')}>
          <option value="">All Colours</option>
          {colourOptions.map((f) => (
            <option key={f} value={f}>
              {f}
            </option>
          ))}
        </Filter>
        <Filter label="Sort By" value={sort} onChange={(v) => setSort(v as SortKey)}>
          <option value="newest">Newest First</option>
          <option value="price-asc">Price: Low to High</option>
          <option value="price-desc">Price: High to Low</option>
        </Filter>
      </div>

      <div className="ip-viewbar">
        <p className="ip-sr" role="status" aria-live="polite">
          {visible.length} {visible.length === 1 ? 'iPhone' : 'iPhones'} shown
        </p>
        <div className="ip-views" role="group" aria-label="Layout">
          <button
            type="button"
            className={`ip-view${view === 'grid' ? ' is-active' : ''}`}
            aria-label="Grid view"
            aria-pressed={view === 'grid'}
            onClick={() => setView('grid')}
          >
            <LayoutGrid size={20} aria-hidden="true" />
          </button>
          <button
            type="button"
            className={`ip-view${view === 'list' ? ' is-active' : ''}`}
            aria-label="List view"
            aria-pressed={view === 'list'}
            onClick={() => setView('list')}
          >
            <List size={20} aria-hidden="true" />
          </button>
        </div>
      </div>

      {unpricedCount > 0 && priceRanges.some((r) => r.id === price) && (
        <p className="ip-note">
          Models with price on enquiry are not included in price ranges. Choose “All Prices” to see them.
        </p>
      )}

      {visible.length > 0 ? (
        <div className={`ip-grid${view === 'list' ? ' is-list' : ''}`}>
          {visible.map((m, i) => (
            <ProductCard
              key={`${m.id}-${colour}`}
              model={m}
              eager={i < 3}
              colourFilter={colour}
              saved={savedIds.includes(m.id)}
              onToggleSave={() => onSave(m.id)}
            />
          ))}
        </div>
      ) : iphoneModels.length === 0 ? (
        <div className="ip-empty">
          <p>{emptyMessage}</p>
        </div>
      ) : (
        <div className="ip-empty">
          <p>No iPhone matches these filters.</p>
          {filtersActive && (
            <button type="button" className="secondary-btn" onClick={clearAll}>
              Clear filters
            </button>
          )}
        </div>
      )}
    </main>
  )
}
