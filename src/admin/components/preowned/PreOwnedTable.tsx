import { useEffect, useState } from 'react'
import SafeImage from '../SafeImage'
import type { MouseEvent as ReactMouseEvent } from 'react'
import { Archive, ArchiveRestore, BatteryMedium, ChevronLeft, ChevronRight, CircleCheck, Eye, Gauge, Image as ImageIcon, MoreHorizontal, Pencil, Smartphone, Send, Tag, Trash2, Undo2, Boxes } from 'lucide-react'
import { pageList, statusLabel } from '../products/categoryMeta'
import { formatLkr } from '../../format'
import { batteryTone } from '../../types/preOwned'
import type { AdminPhone } from '../../types/preOwned'

export type PhoneAction = 'view' | 'edit' | 'battery' | 'condition' | 'price' | 'stock' | 'images' | 'publish' | 'unpublish' | 'sold' | 'in-stock' | 'archive' | 'restore' | 'delete'

interface Props {
  view: 'list' | 'grid'
  phones: AdminPhone[]
  total: number
  page: number
  pageSize: number
  selected: string[]
  busyId: string | null
  onSelect: (ids: string[]) => void
  onPage: (page: number) => void
  onAction: (action: PhoneAction, phone: AdminPhone) => void
}

const conditionClass = (c: string) => ({ excellent: 'excellent', good: 'good', 'like new': 'likenew', used: 'used' }[c.toLowerCase()] ?? 'other')

function Thumb({ phone }: { phone: AdminPhone }) {
  const src = phone.images[0]?.src
  return <SafeImage src={src} fallback={<span><Smartphone size={22} aria-hidden="true" /></span>} />
}
function Battery({ value }: { value: number | null }) {
  if (value === null) return <span className="adm-po-nobatt">—</span>
  return <span className={`adm-po-batt ${batteryTone(value)}`}><BatteryMedium size={26} aria-hidden="true" />{value}%</span>
}
const Condition = ({ value }: { value: string }) => (value ? <span className={`adm-po-cond ${conditionClass(value)}`}>{value}</span> : <span className="adm-po-nobatt">—</span>)
const StatusPill = ({ p }: { p: AdminPhone }) => <span className={`adm-status-pill ${p.status}`}>{p.availability === 'sold' && p.status !== 'archived' ? 'Sold' : statusLabel(p.status)}</span>

export default function PreOwnedTable({ view, phones, total, page, pageSize, selected, busyId, onSelect, onPage, onAction }: Props) {
  const [menu, setMenu] = useState<{ id: string; top?: number; bottom?: number; right: number } | null>(null)
  const pages = Math.max(1, Math.ceil(total / pageSize))
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1
  const to = Math.min(page * pageSize, total)
  const allSelected = phones.length > 0 && phones.every((p) => selected.includes(p.id))
  const menuPhone = menu ? phones.find((p) => p.id === menu.id) : undefined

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

  const run = (a: PhoneAction, p: AdminPhone) => { setMenu(null); onAction(a, p) }
  const openMenu = (e: ReactMouseEvent<HTMLButtonElement>, id: string) => {
    if (menu?.id === id) { setMenu(null); return }
    const r = e.currentTarget.getBoundingClientRect()
    const right = Math.max(8, window.innerWidth - r.right)
    // The menu is tall: open upwards when there is not enough room below.
    setMenu(window.innerHeight - r.bottom < 440 ? { id, bottom: window.innerHeight - r.top + 6, right } : { id, top: r.bottom + 6, right })
  }
  const trigger = (p: AdminPhone) => (
    <button type="button" className="adm-action-trigger" aria-haspopup="menu" aria-expanded={menu?.id === p.id} aria-label={`Actions for ${p.name} ${p.storage}`} onClick={(e) => openMenu(e, p.id)}><MoreHorizontal size={22} /></button>
  )

  return (
    <div className="adm-product-table-card">
      {view === 'list' ? (
        <div className="adm-table-wrap">
          <table className="adm-table adm-products-table adm-po-table">
            <thead>
              <tr>
                <th className="c-check"><input type="checkbox" checked={allSelected} onChange={() => onSelect(allSelected ? selected.filter((id) => !phones.some((p) => p.id === id)) : [...new Set([...selected, ...phones.map((p) => p.id)])])} aria-label="Select all phones on this page" /></th>
                <th colSpan={2}>Phone</th><th>Storage</th><th>Battery Health</th><th>Condition</th><th>Price (LKR)</th><th>Stock</th><th>Status</th><th className="c-action">Action</th>
              </tr>
            </thead>
            <tbody>
              {phones.map((p) => (
                <tr key={p.id} className={busyId === p.id ? 'is-busy' : undefined}>
                  <td className="c-check"><input type="checkbox" checked={selected.includes(p.id)} onChange={(e) => onSelect(e.target.checked ? [...selected, p.id] : selected.filter((x) => x !== p.id))} aria-label={`Select ${p.name}`} /></td>
                  <td className="adm-prod-image"><Thumb phone={p} /></td>
                  <td className="adm-prod-info"><div className="adm-prod-name">{p.name}</div><div className="adm-prod-sub">{p.imei ? `IMEI: ${p.imei}` : p.color || '—'}</div></td>
                  <td>{p.storage ? <span className="adm-po-storage">{p.storage}</span> : '—'}</td>
                  <td><Battery value={p.battery_health} /></td>
                  <td><Condition value={p.physical_condition} /></td>
                  <td className="adm-price">{formatLkr(p.price_lkr)}</td>
                  <td className="adm-po-stock">{p.stock_quantity ?? '—'}</td>
                  <td><StatusPill p={p} /></td>
                  <td className="c-action">{trigger(p)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="adm-product-grid">
          {phones.map((p) => (
            <article key={p.id} className="adm-product-tile">
              <div className="adm-tile-image"><Thumb phone={p} /></div>
              <strong>{p.name}</strong>
              <span>{[p.storage, p.color].filter(Boolean).join(' · ') || '—'}</span>
              <b>{formatLkr(p.price_lkr)}</b>
              <div className="adm-tile-row"><Battery value={p.battery_health} /><Condition value={p.physical_condition} /></div>
              <div className="adm-tile-row"><StatusPill p={p} />{trigger(p)}</div>
            </article>
          ))}
        </div>
      )}

      {total > pageSize && (
        <div className="adm-product-pagination">
          <span>Showing {from} – {to} of {total} phones{selected.length ? ` · ${selected.length} selected` : ''}</span>
          <nav aria-label="Pagination">
            <button type="button" className="adm-page-btn" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Previous page"><ChevronLeft size={18} /></button>
            {pageList(page, pages).map((n, i) => n === '…'
              ? <span key={`gap${i}`} className="adm-page-gap" aria-hidden="true">…</span>
              : <button key={n} type="button" className={`adm-page-btn${n === page ? ' on' : ''}`} aria-current={n === page ? 'page' : undefined} onClick={() => onPage(n)}>{n}</button>)}
            <button type="button" className="adm-page-btn" disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label="Next page"><ChevronRight size={18} /></button>
          </nav>
        </div>
      )}

      {menu && menuPhone && (
        <div className="adm-product-menu" role="menu" style={{ top: menu.top, bottom: menu.bottom, right: menu.right }}>
          <button type="button" role="menuitem" onClick={() => run('view', menuPhone)}><Eye size={16} /> View details</button>
          <button type="button" role="menuitem" onClick={() => run('edit', menuPhone)}><Pencil size={16} /> Edit phone</button>
          <button type="button" role="menuitem" onClick={() => run('battery', menuPhone)}><Gauge size={16} /> Update battery health</button>
          <button type="button" role="menuitem" onClick={() => run('condition', menuPhone)}><CircleCheck size={16} /> Update condition</button>
          <button type="button" role="menuitem" onClick={() => run('price', menuPhone)}><Tag size={16} /> Change price</button>
          <button type="button" role="menuitem" onClick={() => run('stock', menuPhone)}><Boxes size={16} /> Update stock</button>
          <button type="button" role="menuitem" onClick={() => run('images', menuPhone)}><ImageIcon size={16} /> Manage images</button>
          {menuPhone.status === 'published'
            ? <button type="button" role="menuitem" onClick={() => run('unpublish', menuPhone)}><Undo2 size={16} /> Unpublish</button>
            : <button type="button" role="menuitem" onClick={() => run('publish', menuPhone)}><Send size={16} /> Publish</button>}
          {menuPhone.availability === 'sold'
            ? <button type="button" role="menuitem" onClick={() => run('in-stock', menuPhone)}><Undo2 size={16} /> Mark as in stock</button>
            : <button type="button" role="menuitem" onClick={() => run('sold', menuPhone)}><CircleCheck size={16} /> Mark as sold</button>}
          {menuPhone.status === 'archived'
            ? <button type="button" role="menuitem" onClick={() => run('restore', menuPhone)}><ArchiveRestore size={16} /> Restore from archive</button>
            : <button type="button" role="menuitem" onClick={() => run('archive', menuPhone)}><Archive size={16} /> Archive</button>}
          <button type="button" role="menuitem" className="danger" onClick={() => run('delete', menuPhone)}><Trash2 size={16} /> Delete</button>
        </div>
      )}
    </div>
  )
}
