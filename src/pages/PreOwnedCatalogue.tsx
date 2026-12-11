import { useMemo, useState, type ReactNode } from 'react'
import { ChevronDown, LayoutGrid, List, Search } from 'lucide-react'
import PreOwnedCard from '../components/PreOwnedCard'
import WhatsAppLogo from '../components/WhatsAppLogo'
import { usePreOwnedProducts } from '../data/preOwned/preOwnedRepository'
import { usePreOwnedWishlist } from '../lib/usePreOwnedWishlist'
import { PRE_OWNED_PATH } from '../data/routes'
import {
  NO_FILTERS,
  batteryOptions,
  buildGeneralPreOwnedWhatsAppUrl,
  filterPreOwned,
  preOwnedPriceRanges,
  type PreOwnedFilters,
  type PreOwnedSort,
} from '../lib/preOwned'
import type { PhysicalCondition } from '../types/preOwned'
import './PreOwned.css'

const GRADES: PhysicalCondition[] = ['Like New', 'Excellent', 'Good', 'Used']

function Filter({ label, value, onChange, children }: { label: string; value: string; onChange: (v: string) => void; children: ReactNode }) {
  return (
    <label className="po-filter">
      <span className="po-filter-label">{label}</span>
      <span className="po-select-wrap">
        <select className="po-select" value={value} onChange={(e) => onChange(e.target.value)}>
          {children}
        </select>
        <ChevronDown size={16} aria-hidden="true" />
      </span>
    </label>
  )
}

/** /pre-owned-iphones: heading, working search and filters (laid out like the iPhones page), and the card grid. Stock comes from the pre-owned repository only. */
export default function PreOwnedCatalogue() {
  const { products: all, loading } = usePreOwnedProducts()
  const { isSaved, toggleSave } = usePreOwnedWishlist(PRE_OWNED_PATH)
  const [f, setF] = useState<PreOwnedFilters>(NO_FILTERS)
  const [view, setView] = useState<'grid' | 'list'>('grid')
  const set = <K extends keyof PreOwnedFilters>(key: K) => (v: string) => setF((cur) => ({ ...cur, [key]: v as PreOwnedFilters[K] }))

  // Filter choices follow the stock that really exists.
  const models = useMemo(() => Array.from(new Set(all.map((p) => p.name))), [all])
  const storages = useMemo(() => Array.from(new Set(all.map((p) => p.storage))).sort((a, b) => parseInt(a) - parseInt(b)), [all])
  const grades = useMemo(() => GRADES.filter((g) => all.some((p) => p.physical_condition === g)), [all])

  const visible = useMemo(() => filterPreOwned(all, f), [all, f])
  const active = f.query || f.model || f.storage || f.condition || f.battery || f.price

  return (
    <main className="po-page">
      <header className="po-hero" aria-labelledby="po-title">
        <h1 id="po-title">
          Pre-Owned <span>iPhones</span>
        </h1>
        <p>
          Genuine, tested and trusted iPhones at the best value. <br />
          Fully inspected, verified and ready to use.
        </p>
      </header>

      <div className="po-toolbar" role="search">
        <label className="po-search">
          <Search size={18} aria-hidden="true" />
          <input
            type="search"
            value={f.query}
            onChange={(e) => set('query')(e.target.value)}
            placeholder="Search model, storage or colour..."
            aria-label="Search iPhone model, storage or colour"
          />
        </label>
        <Filter label="Model" value={f.model} onChange={set('model')}>
          <option value="">All Models</option>
          {models.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </Filter>
        <Filter label="Storage" value={f.storage} onChange={set('storage')}>
          <option value="">All Storage</option>
          {storages.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </Filter>
        <Filter label="Condition" value={f.condition} onChange={set('condition')}>
          <option value="">All Conditions</option>
          {grades.map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
        </Filter>
        <Filter label="Battery Health" value={f.battery} onChange={set('battery')}>
          <option value="">All</option>
          {batteryOptions.map((b) => (
            <option key={b.id} value={b.id}>
              {b.label}
            </option>
          ))}
        </Filter>
        <Filter label="Price Range" value={f.price} onChange={set('price')}>
          <option value="">All Prices</option>
          {preOwnedPriceRanges.map((r) => (
            <option key={r.id} value={r.id}>
              {r.label}
            </option>
          ))}
        </Filter>
        <Filter label="Sort By" value={f.sort} onChange={(v) => set('sort')(v as PreOwnedSort)}>
          <option value="newest">Newest First</option>
          <option value="price-asc">Price: Low to High</option>
          <option value="price-desc">Price: High to Low</option>
          <option value="battery-desc">Battery Health</option>
        </Filter>
      </div>

      <div className="po-viewbar">
        <p className="po-count" role="status" aria-live="polite">
          {visible.length} {visible.length === 1 ? 'product' : 'products'} shown
          {active && (
            <button type="button" className="po-clear" onClick={() => setF((cur) => ({ ...NO_FILTERS, sort: cur.sort }))}>
              Clear filters
            </button>
          )}
        </p>
        <div className="po-views" role="group" aria-label="Layout">
          <button type="button" className={`po-view${view === 'grid' ? ' is-active' : ''}`} aria-label="Grid view" aria-pressed={view === 'grid'} onClick={() => setView('grid')}>
            <LayoutGrid size={20} aria-hidden="true" />
          </button>
          <button type="button" className={`po-view${view === 'list' ? ' is-active' : ''}`} aria-label="List view" aria-pressed={view === 'list'} onClick={() => setView('list')}>
            <List size={20} aria-hidden="true" />
          </button>
        </div>
      </div>

      {visible.length > 0 ? (
        <div className={`po-grid${view === 'list' ? ' po-grid--list' : ''}`}>
          {visible.map((p, i) => (
            <PreOwnedCard key={p.id} product={p} view={view} eager={i < 3} saved={isSaved(p.id)} onToggleSave={() => toggleSave(p.id)} />
          ))}
        </div>
      ) : (
        <div className="po-empty">
          {all.length === 0 && loading ? (
            <p role="status">Loading pre-owned iPhones…</p>
          ) : all.length === 0 ? (
            <>
              <p>
                <strong>New pre-owned iPhones are on the way.</strong>
                <br />
                Message us on WhatsApp to ask what we have available.
              </p>
              <a className="po-btn po-btn--ghost" href={buildGeneralPreOwnedWhatsAppUrl()} target="_blank" rel="noopener noreferrer">
                <WhatsAppLogo />
                Chat on WhatsApp
              </a>
            </>
          ) : (
            <>
              <p>No pre-owned iPhone matches these filters.</p>
              <button type="button" className="po-btn po-btn--ghost" onClick={() => setF(NO_FILTERS)}>
                Clear filters
              </button>
            </>
          )}
        </div>
      )}
    </main>
  )
}
