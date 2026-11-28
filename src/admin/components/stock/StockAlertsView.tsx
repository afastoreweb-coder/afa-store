import { useCallback, useEffect, useState } from 'react'
import { BellRing, CircleAlert, CircleCheck, SlidersHorizontal } from 'lucide-react'
import { Link } from 'react-router-dom'
import { getAlerts } from '../../services/stockService'
import { itemKey } from '../../services/stockService'
import type { InventoryItem, StockAlert } from '../../types/stock'
import { TYPE_LABEL } from '../../types/stock'
import type { ProductCategory } from '../../types/products'
import { Thumb, TypePill, formatDateTime } from './StockBits'

interface Props {
  active: StockAlert[] | null
  activeError: string
  items: InventoryItem[]
  reloadKey: number
  onRetry: () => void
  onAdjust: (item: InventoryItem) => void
}

/** Dedicated Low Stock Alerts view: active alerts from stock_alerts, with the resolved ones one click away. */
export default function StockAlertsView({ active, activeError, items, reloadKey, onRetry, onAdjust }: Props) {
  const [show, setShow] = useState<'active' | 'resolved'>('active')
  const [resolved, setResolved] = useState<StockAlert[] | null>(null)
  const [resolvedError, setResolvedError] = useState('')

  const loadResolved = useCallback(() => {
    setResolvedError('')
    getAlerts('resolved', 100).then(setResolved).catch((e) => setResolvedError(e instanceof Error ? e.message : 'Could not load resolved alerts.'))
  }, [])
  useEffect(() => { if (show === 'resolved') loadResolved() }, [show, reloadKey, loadResolved])

  const rows = show === 'active' ? active : resolved
  const error = show === 'active' ? activeError : resolvedError
  const byKey = new Map(items.map((i) => [i.key, i]))

  return (
    <section className="adm-st-view">
      <div className="adm-card-head">
        <div><h2>Low Stock Alerts</h2><p>Products at or below their low-stock threshold, and products that are out of stock.</p></div>
        <div className="adm-toggle" role="group" aria-label="Alert status">
          <button type="button" className={show === 'active' ? 'is-on' : ''} aria-pressed={show === 'active'} onClick={() => setShow('active')}>Active{active ? ` (${active.length})` : ''}</button>
          <button type="button" className={show === 'resolved' ? 'is-on' : ''} aria-pressed={show === 'resolved'} onClick={() => setShow('resolved')}>Resolved</button>
        </div>
      </div>

      {error ? (
        <div className="adm-product-empty" role="alert"><CircleAlert size={34} aria-hidden="true" /><strong>Alerts could not be loaded</strong><span>{error}</span>
          <button type="button" className="adm-add-product secondary" onClick={show === 'active' ? onRetry : loadResolved}>Try again</button></div>
      ) : rows === null ? (
        <div className="adm-product-empty" role="status">Loading alerts…</div>
      ) : rows.length === 0 ? (
        <div className="adm-product-empty">{show === 'active' ? <CircleCheck size={34} aria-hidden="true" /> : <BellRing size={34} aria-hidden="true" />}
          <strong>{show === 'active' ? 'No active alerts' : 'No resolved alerts yet'}</strong>
          <span>{show === 'active' ? 'Every product is above its low-stock threshold.' : 'Alerts appear here after stock is replenished above the threshold.'}</span></div>
      ) : (
        <div className="adm-st-table-card">
          <div className="adm-table-wrap">
            <table className="adm-table adm-products-table adm-st-table">
              <thead><tr><th>Product</th><th>Type</th><th>Category</th><th className="num">Current stock</th><th className="num">Threshold</th><th>Alert</th><th>Last updated</th><th className="c-action">Action</th></tr></thead>
              <tbody>
                {rows.map((a) => {
                  const item = byKey.get(itemKey(a.type, a.itemId))
                  const qty = item ? item.quantity : a.quantity
                  const thr = item ? item.threshold : a.threshold
                  return (
                    <tr key={a.id}>
                      <td><div className="adm-st-product"><Thumb src={item?.image ?? a.image} category={a.category as ProductCategory} /><div><div className="adm-prod-name">{a.name}</div><div className="adm-prod-sub">{a.label || '—'}</div></div></div></td>
                      <td><TypePill type={a.type} /></td>
                      <td>{a.category}</td>
                      <td className="num"><b className={`adm-st-qty ${a.condition === 'out_of_stock' ? 'out' : 'low'}`}>{qty}</b></td>
                      <td className="num">{thr}</td>
                      <td>{a.status === 'resolved' ? <span className="adm-stock-pill in">Resolved</span> : <span className={`adm-stock-pill ${a.condition === 'out_of_stock' ? 'out' : 'low'}`}>{a.condition === 'out_of_stock' ? 'Out of Stock' : 'Low Stock'}</span>}</td>
                      <td>{formatDateTime(a.status === 'resolved' && a.resolvedAt ? a.resolvedAt : a.updatedAt)}</td>
                      <td className="c-action">
                        <span className="adm-st-actions">
                          {item && <button type="button" className="adm-st-adjust-btn" onClick={() => onAdjust(item)}><SlidersHorizontal size={15} aria-hidden="true" /> Adjust</button>}
                          <Link className="adm-st-open" to={a.type === 'new' ? '/admin/products' : '/admin/pre-owned'}>Open {TYPE_LABEL[a.type] === 'New' ? 'product' : 'phone'}</Link>
                        </span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  )
}
