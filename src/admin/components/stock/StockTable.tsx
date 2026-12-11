import { useEffect, useState } from 'react'
import SafeImage from '../SafeImage'
import type { MouseEvent as ReactMouseEvent } from 'react'
import { Link } from 'react-router-dom'
import { ArrowDownCircle, ArrowUpCircle, ChevronLeft, ChevronRight, ExternalLink, MoreHorizontal, PencilLine, SlidersHorizontal } from 'lucide-react'
import { pageList } from '../products/categoryMeta'
import { statusOf } from '../../types/stock'
import type { AdjustmentType, InventoryItem } from '../../types/stock'
import { StatusPill, Thumb, TypePill } from './StockBits'

export type StockAction = { kind: 'adjust'; type?: AdjustmentType } | { kind: 'threshold' }

interface Props {
  view: 'list' | 'grid'
  items: InventoryItem[]
  total: number
  page: number
  pageSize: number
  selected: string[]
  /** `adjust` mode shows a visible Adjust button on every row. */
  mode?: 'default' | 'adjust'
  onSelect: (keys: string[]) => void
  onPage: (page: number) => void
  onAction: (action: StockAction, item: InventoryItem) => void
}

const qtyClass = (i: InventoryItem) => `adm-st-qty ${statusOf(i.quantity, i.threshold)}`

export default function StockTable({ view, items, total, page, pageSize, selected, mode = 'default', onSelect, onPage, onAction }: Props) {
  const [menu, setMenu] = useState<{ key: string; top?: number; bottom?: number; right: number } | null>(null)
  const pages = Math.max(1, Math.ceil(total / pageSize))
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1
  const to = Math.min(page * pageSize, total)
  const allSelected = items.length > 0 && items.every((i) => selected.includes(i.key))
  const menuItem = menu ? items.find((i) => i.key === menu.key) : undefined

  useEffect(() => {
    if (!menu) return
    const close = () => setMenu(null)
    const onDown = (e: MouseEvent) => { if (!(e.target as HTMLElement).closest('.adm-product-menu, .adm-action-trigger')) close() }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
    document.addEventListener('mousedown', onDown); document.addEventListener('keydown', esc)
    window.addEventListener('scroll', close, true); window.addEventListener('resize', close)
    return () => {
      document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', esc)
      window.removeEventListener('scroll', close, true); window.removeEventListener('resize', close)
    }
  }, [menu])

  const openMenu = (e: ReactMouseEvent<HTMLButtonElement>, key: string) => {
    if (menu?.key === key) { setMenu(null); return }
    const r = e.currentTarget.getBoundingClientRect()
    const right = Math.max(8, window.innerWidth - r.right)
    setMenu(window.innerHeight - r.bottom < 300 ? { key, bottom: window.innerHeight - r.top + 6, right } : { key, top: r.bottom + 6, right })
  }
  const run = (a: StockAction, i: InventoryItem) => { setMenu(null); onAction(a, i) }
  const trigger = (i: InventoryItem) => (
    <button type="button" className="adm-action-trigger" aria-haspopup="menu" aria-expanded={menu?.key === i.key} aria-label={`Actions for ${i.name} ${i.config}`} onClick={(e) => openMenu(e, i.key)}><MoreHorizontal size={22} /></button>
  )
  const actions = (i: InventoryItem) => (
    <span className="adm-st-actions">
      {mode === 'adjust' && <button type="button" className="adm-st-adjust-btn" onClick={() => onAction({ kind: 'adjust' }, i)}><SlidersHorizontal size={15} aria-hidden="true" /> Adjust</button>}
      {trigger(i)}
    </span>
  )

  return (
    <div className="adm-st-table-card">
      {view === 'list' ? (
        <div className="adm-table-wrap">
          <table className="adm-table adm-products-table adm-st-table">
            <thead>
              <tr>
                <th className="c-check"><input type="checkbox" checked={allSelected} onChange={() => onSelect(allSelected ? selected.filter((k) => !items.some((i) => i.key === k)) : [...new Set([...selected, ...items.map((i) => i.key)])])} aria-label="Select all products on this page" /></th>
                <th>Product</th><th>Type</th><th>Category</th><th className="num">Stock</th><th className="num">Low Stock</th><th>Status</th><th className="c-action">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((i) => (
                <tr key={i.key}>
                  <td className="c-check"><input type="checkbox" checked={selected.includes(i.key)} onChange={(e) => onSelect(e.target.checked ? [...selected, i.key] : selected.filter((k) => k !== i.key))} aria-label={`Select ${i.name}`} /></td>
                  <td>
                    <div className="adm-st-product">
                      <Thumb src={i.image} category={i.category} />
                      <div><div className="adm-prod-name">{i.name}</div><div className="adm-prod-sub">{i.config || '—'}</div></div>
                    </div>
                  </td>
                  <td><TypePill type={i.type} /></td>
                  <td>{i.category}</td>
                  <td className="num"><b className={qtyClass(i)}>{i.quantity}</b></td>
                  <td className="num">{i.threshold}</td>
                  <td><StatusPill status={statusOf(i.quantity, i.threshold)} /></td>
                  <td className="c-action">{actions(i)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="adm-product-grid">
          {items.map((i) => (
            <article key={i.key} className="adm-product-tile">
              <div className="adm-tile-image"><SafeImage src={i.image} fallback={<Thumb src={null} category={i.category} size="lg" />} /></div>
              <strong>{i.name}</strong>
              <span>{i.config || '—'}</span>
              <div className="adm-tile-row"><TypePill type={i.type} /><span>{i.category}</span></div>
              <div className="adm-tile-row"><span>Stock <b className={qtyClass(i)}>{i.quantity}</b> · Low at {i.threshold}</span></div>
              <div className="adm-tile-row"><StatusPill status={statusOf(i.quantity, i.threshold)} />{actions(i)}</div>
            </article>
          ))}
        </div>
      )}

      <div className="adm-product-pagination">
        <span>Showing {from} – {to} of {total} products{selected.length ? ` · ${selected.length} selected` : ''}</span>
        {total > pageSize && (
          <nav aria-label="Pagination">
            <button type="button" className="adm-page-btn" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Previous page"><ChevronLeft size={18} /></button>
            {pageList(page, pages).map((n, idx) => n === '…'
              ? <span key={`gap${idx}`} className="adm-page-gap" aria-hidden="true">…</span>
              : <button key={n} type="button" className={`adm-page-btn${n === page ? ' on' : ''}`} aria-current={n === page ? 'page' : undefined} onClick={() => onPage(n)}>{n}</button>)}
            <button type="button" className="adm-page-btn" disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label="Next page"><ChevronRight size={18} /></button>
          </nav>
        )}
      </div>

      {menu && menuItem && (
        <div className="adm-product-menu" role="menu" style={{ top: menu.top, bottom: menu.bottom, right: menu.right }}>
          <button type="button" role="menuitem" onClick={() => run({ kind: 'adjust' }, menuItem)}><SlidersHorizontal size={16} /> Adjust stock</button>
          <button type="button" role="menuitem" onClick={() => run({ kind: 'adjust', type: 'increase' }, menuItem)}><ArrowUpCircle size={16} /> Increase stock</button>
          <button type="button" role="menuitem" onClick={() => run({ kind: 'adjust', type: 'decrease' }, menuItem)}><ArrowDownCircle size={16} /> Decrease stock</button>
          <button type="button" role="menuitem" onClick={() => run({ kind: 'adjust', type: 'set' }, menuItem)}><PencilLine size={16} /> Set exact quantity</button>
          <button type="button" role="menuitem" onClick={() => run({ kind: 'threshold' }, menuItem)}><PencilLine size={16} /> Low-stock threshold</button>
          <Link role="menuitem" className="adm-st-menu-link" to={menuItem.type === 'new' ? '/admin/products' : '/admin/pre-owned'} onClick={() => setMenu(null)}><ExternalLink size={16} /> Open in {menuItem.type === 'new' ? 'Products' : 'Pre-Owned Phones'}</Link>
        </div>
      )}
    </div>
  )
}
