import { CATEGORY_PLURAL, PRODUCT_CATEGORIES } from '../../types/products'
import type { ProductCategory } from '../../types/products'
import { ALL_ICON, CATEGORY_ICON } from './categoryMeta'

interface Props {
  selected: ProductCategory | null
  /** Real counts from the loaded catalogue. `null` while loading. */
  counts: { all: number; byCategory: Record<ProductCategory, number> } | null
  onSelect: (category: ProductCategory | null) => void
}

export default function CategoryCards({ selected, counts, onSelect }: Props) {
  const show = (n: number | undefined) => (counts ? String(n ?? 0) : '—')
  return (
    <div className="adm-category-grid" role="group" aria-label="Filter by category">
      <button type="button" className={`adm-category-card is-all${selected === null ? ' is-selected' : ''}`} aria-pressed={selected === null} onClick={() => onSelect(null)}>
        <span className="adm-cat-icon boxed"><ALL_ICON size={30} aria-hidden="true" /></span>
        <span className="adm-cat-text">
          <span className="adm-cat-label">All Products</span>
          <strong>{show(counts?.all)}</strong>
          <small>Total items</small>
        </span>
      </button>
      {PRODUCT_CATEGORIES.map((cat) => {
        const Icon = CATEGORY_ICON[cat]
        return (
          <button key={cat} type="button" className={`adm-category-card${selected === cat ? ' is-selected' : ''}`} aria-pressed={selected === cat} onClick={() => onSelect(cat)}>
            <span className="adm-cat-icon"><Icon size={34} aria-hidden="true" /></span>
            <span className="adm-cat-text">
              <span className="adm-cat-label">{CATEGORY_PLURAL[cat]}</span>
              <strong>{show(counts?.byCategory[cat])}</strong>
            </span>
          </button>
        )
      })}
    </div>
  )
}
