import { AlertTriangle, ArrowUp, Box, Layers, PackageX } from 'lucide-react'
import type { InventoryItem } from '../../types/stock'
import { statusOf } from '../../types/stock'

interface Props { items: InventoryItem[] | null; netChange: number | null }

/** All four figures are computed from the real inventory rows; `null` items = still loading. */
export default function StockStats({ items, netChange }: Props) {
  const n = (v: number | null) => (v === null ? '—' : String(v))
  const units = items ? items.reduce((s, i) => s + i.quantity, 0) : null
  const inStock = items ? items.filter((i) => statusOf(i.quantity, i.threshold) === 'in').length : null
  const low = items ? items.filter((i) => statusOf(i.quantity, i.threshold) === 'low').length : null
  const out = items ? items.filter((i) => statusOf(i.quantity, i.threshold) === 'out').length : null
  const before = units !== null && netChange !== null ? units - netChange : null
  const pct = before && before > 0 && netChange !== null ? Math.abs((netChange / before) * 100).toFixed(1) : null
  const share = items && items.length ? Math.round(((inStock ?? 0) / items.length) * 100) : null

  return (
    <div className="adm-stats adm-st-stats">
      <article className="adm-card adm-stat adm-tone-gold">
        <div className="adm-stat-icon"><Layers size={30} aria-hidden="true" /></div>
        <div className="adm-stat-body">
          <div className="adm-stat-label">Total Stock</div>
          <div className="adm-stat-value">{n(units)}</div>
          {netChange !== null && netChange !== 0 && <div className={`adm-stat-note ${netChange < 0 ? 'down' : ''}`}><ArrowUp size={15} aria-hidden="true" />{netChange > 0 ? '+' : '−'}{Math.abs(netChange)}{pct ? ` (${pct}%)` : ''} <small>30 days</small></div>}
        </div>
      </article>
      <article className="adm-card adm-stat adm-tone-green">
        <div className="adm-stat-icon"><Box size={30} aria-hidden="true" /></div>
        <div className="adm-stat-body">
          <div className="adm-stat-label">In Stock</div>
          <div className="adm-stat-value">{n(inStock)}</div>
          {share !== null && <div className="adm-stat-note"><ArrowUp size={15} aria-hidden="true" />{share}% of items</div>}
        </div>
      </article>
      <article className="adm-card adm-stat adm-tone-amber">
        <div className="adm-stat-icon"><AlertTriangle size={30} aria-hidden="true" /></div>
        <div className="adm-stat-body">
          <div className="adm-stat-label">Low Stock</div>
          <div className="adm-stat-value">{n(low)}</div>
        </div>
      </article>
      <article className="adm-card adm-stat adm-tone-red">
        <div className="adm-stat-icon"><PackageX size={30} aria-hidden="true" /></div>
        <div className="adm-stat-body">
          <div className="adm-stat-label">Out of Stock</div>
          <div className="adm-stat-value">{n(out)}</div>
        </div>
      </article>
    </div>
  )
}
