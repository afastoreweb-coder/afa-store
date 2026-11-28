import { useEffect, useState } from 'react'
import type { MouseEvent as ReactMouseEvent } from 'react'
import { Archive, ChevronLeft, ChevronRight, Eye, EyeOff, Image as ImageIcon, MoreHorizontal, Package, Pencil, Send, Trash2, Undo2, Boxes } from 'lucide-react'
import { CATEGORY_ICON, pageList, statusLabel } from './categoryMeta'
import { formatLkr } from '../../format'
import { stockOf, stockState } from '../../types/products'
import type { StoreProduct } from '../../types/products'

export type RowAction = 'view' | 'edit' | 'stock' | 'images' | 'toggle-visibility' | 'publish' | 'unpublish' | 'archive' | 'delete'

interface Props {
  view: 'list' | 'grid'
  products: StoreProduct[]
  total: number
  page: number
  pageSize: number
  selected: string[]
  busyId: string | null
  onSelect: (ids: string[]) => void
  onPage: (page: number) => void
  onAction: (action: RowAction, product: StoreProduct) => void
}

function StockPill({ qty }: { qty: number }) {
  const s = stockState(qty)
  return <span className={`adm-stock-pill ${s}`}>{s === 'out' ? 'Out of Stock' : s === 'low' ? `Low Stock (${qty})` : `In Stock (${qty})`}</span>
}

function variantLine(p: StoreProduct): string {
  const first = p.variants[0]
  if (!first) return p.model_number || '—'
  const text = [first.label, first.colour].filter(Boolean).join(' · ') || p.model_number || '—'
  return p.variants.length > 1 ? `${text} +${p.variants.length - 1} more` : text
}

export default function ProductsTable({ view, products, total, page, pageSize, selected, busyId, onSelect, onPage, onAction }: Props) {
  const [menu, setMenu] = useState<{ id: string; top: number; right: number } | null>(null)
  const pages = Math.max(1, Math.ceil(total / pageSize))
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1
  const to = Math.min(page * pageSize, total)
  const allSelected = products.length > 0 && products.every((p) => selected.includes(p.id))
  const menuProduct = menu ? products.find((p) => p.id === menu.id) : undefined

  useEffect(() => {
    if (!menu) return
    const close = () => setMenu(null)
    const onDown = (e: MouseEvent) => { if (!(e.target as HTMLElement).closest('.adm-product-menu, .adm-action-trigger')) close() }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', esc)
    window.addEventListener('scroll', close, true)
    window.addEventListener('resize', close)
    return () => {
      document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', esc)
      window.removeEventListener('scroll', close, true); window.removeEventListener('resize', close)
    }
  }, [menu])

  const run = (action: RowAction, p: StoreProduct) => { setMenu(null); onAction(action, p) }
  const openMenu = (e: ReactMouseEvent<HTMLButtonElement>, id: string) => {
    if (menu?.id === id) { setMenu(null); return }
    const r = e.currentTarget.getBoundingClientRect()
    setMenu({ id, top: r.bottom + 6, right: Math.max(8, window.innerWidth - r.right) })
  }

  return (
    <div className="adm-product-table-card">
      {view === 'list' ? (
        <div className="adm-table-wrap">
          <table className="adm-table adm-products-table">
            <thead>
              <tr>
                <th className="c-check"><input type="checkbox" checked={allSelected} onChange={() => onSelect(allSelected ? selected.filter((id) => !products.some((p) => p.id === id)) : [...new Set([...selected, ...products.map((p) => p.id)])])} aria-label="Select all products on this page" /></th>
                <th colSpan={2}>Product</th>
                <th>Category</th>
                <th>Price (LKR)</th>
                <th>Stock</th>
                <th>Status</th>
                <th>Visibility</th>
                <th className="c-action">Action</th>
              </tr>
            </thead>
            <tbody>
              {products.map((p) => {
                const Icon = CATEGORY_ICON[p.category]
                const qty = stockOf(p)
                return (
                  <tr key={p.id} className={busyId === p.id ? 'is-busy' : undefined}>
                    <td className="c-check"><input type="checkbox" checked={selected.includes(p.id)} onChange={(e) => onSelect(e.target.checked ? [...selected, p.id] : selected.filter((x) => x !== p.id))} aria-label={`Select ${p.name}`} /></td>
                    <td className="adm-prod-image">{p.main_image_url ? <img src={p.main_image_url} alt="" loading="lazy" /> : <span><Package size={22} aria-hidden="true" /></span>}</td>
                    <td className="adm-prod-info"><div className="adm-prod-name">{p.name}</div><div className="adm-prod-sub">{variantLine(p)}</div></td>
                    <td><span className="adm-cat-pill"><Icon size={18} aria-hidden="true" />{p.category === 'iPhone' ? 'iPhone' : p.category}</span></td>
                    <td className="adm-price">{formatLkr(p.selling_price_lkr)}</td>
                    <td><StockPill qty={qty} /></td>
                    <td><span className={`adm-status-pill ${p.status}`}>{statusLabel(p.status)}</span></td>
                    <td>
                      <button type="button" role="switch" aria-checked={p.is_visible} className={`adm-visibility${p.is_visible ? ' on' : ''}`} disabled={busyId === p.id}
                        aria-label={`${p.is_visible ? 'Hide' : 'Show'} ${p.name} on website`} onClick={() => onAction('toggle-visibility', p)}><i /></button>
                    </td>
                    <td className="c-action"><button type="button" className="adm-action-trigger" aria-haspopup="menu" aria-expanded={menu?.id === p.id} aria-label={`Actions for ${p.name}`} onClick={(e) => openMenu(e, p.id)}><MoreHorizontal size={22} /></button></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="adm-product-grid">
          {products.map((p) => (
            <article key={p.id} className="adm-product-tile">
              <div className="adm-tile-image">{p.main_image_url ? <img src={p.main_image_url} alt="" loading="lazy" /> : <Package size={30} aria-hidden="true" />}</div>
              <strong>{p.name}</strong>
              <span>{variantLine(p)}</span>
              <b>{formatLkr(p.selling_price_lkr)}</b>
              <div className="adm-tile-row"><StockPill qty={stockOf(p)} /><span className={`adm-status-pill ${p.status}`}>{statusLabel(p.status)}</span></div>
              <div className="adm-tile-row">
                <button type="button" role="switch" aria-checked={p.is_visible} className={`adm-visibility${p.is_visible ? ' on' : ''}`} disabled={busyId === p.id} aria-label={`${p.is_visible ? 'Hide' : 'Show'} ${p.name} on website`} onClick={() => onAction('toggle-visibility', p)}><i /></button>
                <button type="button" className="adm-action-trigger" aria-haspopup="menu" aria-label={`Actions for ${p.name}`} onClick={(e) => openMenu(e, p.id)}><MoreHorizontal size={22} /></button>
              </div>
            </article>
          ))}
        </div>
      )}

      <div className="adm-product-pagination">
        <span>Showing {from} – {to} of {total} products{selected.length ? ` · ${selected.length} selected` : ''}</span>
        <nav aria-label="Pagination">
          <button type="button" className="adm-page-btn" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Previous page"><ChevronLeft size={18} /></button>
          {pageList(page, pages).map((n, i) => n === '…'
            ? <span key={`gap${i}`} className="adm-page-gap" aria-hidden="true">…</span>
            : <button key={n} type="button" className={`adm-page-btn${n === page ? ' on' : ''}`} aria-current={n === page ? 'page' : undefined} onClick={() => onPage(n)}>{n}</button>)}
          <button type="button" className="adm-page-btn" disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label="Next page"><ChevronRight size={18} /></button>
        </nav>
      </div>

      {menu && menuProduct && (
        <div className="adm-product-menu" role="menu" style={{ top: menu.top, right: menu.right }}>
          <button type="button" role="menuitem" onClick={() => run('view', menuProduct)}><Eye size={16} /> View details</button>
          <button type="button" role="menuitem" onClick={() => run('edit', menuProduct)}><Pencil size={16} /> Edit product</button>
          <button type="button" role="menuitem" onClick={() => run('stock', menuProduct)}><Boxes size={16} /> Update stock</button>
          <button type="button" role="menuitem" onClick={() => run('images', menuProduct)}><ImageIcon size={16} /> Manage images</button>
          <button type="button" role="menuitem" onClick={() => run('toggle-visibility', menuProduct)}>{menuProduct.is_visible ? <><EyeOff size={16} /> Hide on website</> : <><Eye size={16} /> Show on website</>}</button>
          {menuProduct.status === 'published'
            ? <button type="button" role="menuitem" onClick={() => run('unpublish', menuProduct)}><Undo2 size={16} /> Unpublish</button>
            : <button type="button" role="menuitem" onClick={() => run('publish', menuProduct)}><Send size={16} /> Publish</button>}
          {menuProduct.status !== 'archived' && <button type="button" role="menuitem" onClick={() => run('archive', menuProduct)}><Archive size={16} /> Archive</button>}
          <button type="button" role="menuitem" className="danger" onClick={() => run('delete', menuProduct)}><Trash2 size={16} /> Delete</button>
        </div>
      )}
    </div>
  )
}
