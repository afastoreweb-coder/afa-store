import { useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import ProductGrid from './ProductGrid'
import { hasConfirmedPrice, type Product } from '../data/products'

export interface CatalogueFilter {
  id: string
  label: string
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
}

/** Search + filters + sort + grid, with empty and error-safe states. Used by the Mac page and All products. */
export default function Catalogue({ title, intro, products, filters, returnTo, searchLabel, emptyText }: Props) {
  const [query, setQuery] = useState('')
  const [picked, setPicked] = useState<Record<string, string>>({})
  const [sort, setSort] = useState<Sort>('featured')

  const options = useMemo(
    () =>
      Object.fromEntries(
        filters.map((f) => [f.id, Array.from(new Set(products.map(f.get).filter(Boolean)))]),
      ) as Record<string, string[]>,
    [filters, products],
  )

  const visible = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean)
    const list = products.filter((p) => {
      const hay = [p.name, p.subtitle, p.family, ...p.specs.map((s) => s.value), ...p.colours.map((c) => c.name)]
        .join(' ')
        .toLowerCase()
      if (!words.every((w) => hay.includes(w))) return false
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
  }, [products, query, picked, sort, filters])

  const active = Boolean(query || Object.values(picked).some(Boolean))
  const clear = () => {
    setQuery('')
    setPicked({})
  }

  return (
    <main className="cat-page">
      <header className="cat-head">
        <h1>{title}</h1>
        <p>{intro}</p>
      </header>

      {products.length === 0 ? (
        <div className="cat-empty">
          <p>{emptyText}</p>
        </div>
      ) : (
        <>
          <div className="cat-toolbar">
            <label className="cat-search">
              <Search size={18} aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={searchLabel}
                aria-label={searchLabel}
              />
            </label>
            {filters.map((f) =>
              options[f.id].length > 1 ? (
                <label key={f.id} className="cat-filter">
                  <span>{f.label}</span>
                  <select value={picked[f.id] ?? ''} onChange={(e) => setPicked((s) => ({ ...s, [f.id]: e.target.value }))}>
                    <option value="">All</option>
                    {options[f.id].map((o) => (
                      <option key={o} value={o}>
                        {o}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null,
            )}
            <label className="cat-filter">
              <span>Sort by</span>
              <select value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
                <option value="featured">Featured</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
                <option value="name">Name</option>
              </select>
            </label>
          </div>

          <p className="cat-count" role="status" aria-live="polite">
            {visible.length} {visible.length === 1 ? 'product' : 'products'} shown
          </p>

          {visible.length > 0 ? (
            <ProductGrid products={visible} returnTo={returnTo} />
          ) : (
            <div className="cat-empty">
              <p>No products match these filters.</p>
              {active && (
                <button type="button" className="secondary-btn" onClick={clear}>
                  Clear filters
                </button>
              )}
            </div>
          )}
        </>
      )}
    </main>
  )
}
