import { useMemo, useState } from 'react'
import { ChevronDown, LayoutGrid, List, Search } from 'lucide-react'
import ProductGrid from './ProductGrid'
import { PRICE_SOON, hasConfirmedPrice, type Product } from '../data/products'
import { ENQUIRY_RANGE_ID, priceRanges } from '../data/iphones'
import '../pages/IPhones.css'

export interface CatalogueFilter {
  id: string
  label: string
  /** first option of the select, e.g. "All Models" (defaults to "All") */
  allLabel?: string
  /** value of this filter for one product ('' = does not apply) */
  get: (p: Product) => string
}

type Sort = 'featured' | 'price-asc' | 'price-desc' | 'name'

interface Props {
  title: string
  intro: string
  products: Product[]
  filters: CatalogueFilter[]
  returnTo: string
  searchLabel: string
  /** shown instead of the grid when there are no products at all */
  emptyText: string
  /** extra class on the page, used by each category's own stylesheet (e.g. "cat-ipad") */
  className?: string
}

/**
 * Search + filters + price range + sort + grid/list, with empty and error-safe states.
 * Used by Mac, iPad, Apple Watch, AirPods, Accessories and All products.
 * The toolbar and the count bar are rendered independently of the product list, so they stay visible with zero products.
 */
export default function Catalogue({ title, intro, products, filters, returnTo, searchLabel, emptyText, className }: Props) {
  const [query, setQuery] = useState('')
  const [picked, setPicked] = useState<Record<string, string>>({})
  const [price, setPrice] = useState('')
  const [sort, setSort] = useState<Sort>('featured')
  const [view, setView] = useState<'grid' | 'list'>('grid')

  const options = useMemo(
    () =>
      Object.fromEntries(
        filters.map((f) => [f.id, Array.from(new Set(products.map(f.get).filter(Boolean)))]),
      ) as Record<string, string[]>,
    [filters, products],
  )

  const unpricedCount = useMemo(() => products.filter((p) => !hasConfirmedPrice(p)).length, [products])

  const visible = useMemo(() => {
    const range = priceRanges.find((r) => r.id === price)
    const words = query.toLowerCase().split(/\s+/).filter(Boolean)
    const list = products.filter((p) => {
      const hay = [p.name, p.subtitle, p.family, ...p.specs.map((s) => s.value), ...p.colours.map((c) => c.name)]
        .join(' ')
        .toLowerCase()
      if (!words.every((w) => hay.includes(w))) return false
      // A product without a confirmed price is never treated as 0: it only matches "Price coming soon".
      if (price === ENQUIRY_RANGE_ID && hasConfirmedPrice(p)) return false
      if (range && !(hasConfirmedPrice(p) && range.test(p.price))) return false
      return filters.every((f) => !picked[f.id] || f.get(p) === picked[f.id])
    })
    if (sort === 'featured') return list
    if (sort === 'name') return [...list].sort((a, b) => a.name.localeCompare(b.name))
    // Products without a confirmed price always sort last and are never treated as 0.
    const dir = sort === 'price-asc' ? 1 : -1
    return [...list].sort((a, b) => {
      const pa = hasConfirmedPrice(a) ? a.price : null
      const pb = hasConfirmedPrice(b) ? b.price : null
      if (pa === null && pb === null) return 0
      if (pa === null) return 1
      if (pb === null) return -1
      return (pa - pb) * dir
    })
  }, [products, query, picked, price, sort, filters])

  const active = Boolean(query || price || Object.values(picked).some(Boolean))
  const clear = () => {
    setQuery('')
    setPicked({})
    setPrice('')
  }

  return (
    <main className={`ip-page${className ? ` ${className}` : ''}`}>
      <header className="cat-head ip-head">
        <h1>{title}</h1>
        <p>{intro}</p>
      </header>

      {/* Toolbar and count bar do not depend on the product list, so they stay visible when the catalogue is empty. */}
      <div className="ip-toolbar is-flex">
        <label className="ip-search">
          <Search size={18} aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`${searchLabel}...`}
            aria-label={searchLabel}
          />
        </label>
        {filters.map((f) =>
          // With products, a filter that has fewer than two different values is pointless and stays hidden (as before).
          // With no products at all every category filter is shown, so the page keeps its full toolbar.
          products.length === 0 || options[f.id].length > 1 ? (
            <label key={f.id} className="ip-filter">
              <span className="ip-filter-label">{f.label}</span>
              <span className="ip-select-wrap">
                <select
                  className="ip-select"
                  value={picked[f.id] ?? ''}
                  onChange={(e) => setPicked((st) => ({ ...st, [f.id]: e.target.value }))}
                >
                  <option value="">{f.allLabel ?? 'All'}</option>
                  {options[f.id].map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
                <ChevronDown size={16} aria-hidden="true" />
              </span>
            </label>
          ) : null,
        )}
        <label className="ip-filter">
          <span className="ip-filter-label">Price Range</span>
          <span className="ip-select-wrap">
            <select className="ip-select" value={price} onChange={(e) => setPrice(e.target.value)}>
              <option value="">All Prices</option>
              {priceRanges.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label}
                </option>
              ))}
              {unpricedCount > 0 && <option value={ENQUIRY_RANGE_ID}>{PRICE_SOON}</option>}
            </select>
            <ChevronDown size={16} aria-hidden="true" />
          </span>
        </label>
        <label className="ip-filter">
          <span className="ip-filter-label">Sort By</span>
          <span className="ip-select-wrap">
            <select className="ip-select" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
              <option value="featured">Featured</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="name">Name</option>
            </select>
            <ChevronDown size={16} aria-hidden="true" />
          </span>
        </label>
      </div>

      <div className="ip-viewbar has-count">
        <p className="ip-count" role="status" aria-live="polite">
          {visible.length} {visible.length === 1 ? 'product' : 'products'} shown
        </p>
        <div className="ip-views" role="group" aria-label="Layout">
          <button type="button" className={`ip-view${view === 'grid' ? ' is-active' : ''}`} aria-label="Grid view" aria-pressed={view === 'grid'} onClick={() => setView('grid')}>
            <LayoutGrid size={20} aria-hidden="true" />
          </button>
          <button type="button" className={`ip-view${view === 'list' ? ' is-active' : ''}`} aria-label="List view" aria-pressed={view === 'list'} onClick={() => setView('list')}>
            <List size={20} aria-hidden="true" />
          </button>
        </div>
      </div>

      {visible.length > 0 ? (
        <ProductGrid products={visible} returnTo={returnTo} view={view} />
      ) : products.length === 0 ? (
        // Nothing in the catalogue yet: empty state only, no product cards.
        <div className="ip-empty">
          <p>{emptyText}</p>
        </div>
      ) : (
        // Products exist but the current search / filters match none of them.
        <div className="ip-empty">
          <p>No products match these filters.</p>
          {active && (
            <button type="button" className="secondary-btn" onClick={clear}>
              Clear filters
            </button>
          )}
        </div>
      )}
    </main>
  )
}
