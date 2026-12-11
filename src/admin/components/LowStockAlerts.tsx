import { ArrowRight, CircleAlert } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { LowStockItem } from '../types/dashboard'
import ProductThumb from './ProductThumb'
import SafeImage from './SafeImage'
import '../stock.css'

interface Props { items: LowStockItem[]; total?: number | null; error?: string }

/** Most urgent stock alerts (out of stock first, then lowest quantity). Rows come from the real stock_alerts table. */
export default function LowStockAlerts({ items, total = null, error }: Props) {
  return (
    <section className="adm-card adm-low-card" aria-labelledby="low-stock-title">
      <div className="adm-card-head">
        <h2 id="low-stock-title">Low Stock Alerts {total !== null && total > 0 && <span className="adm-st-count-badge">{total}</span>}</h2>
        <Link className="adm-link adm-st-link" to="/admin/stock?tab=alerts">View All <ArrowRight size={16} aria-hidden="true" /></Link>
      </div>
      <ul className="adm-low-list">
        {items.map((it) => (
          <li key={it.productId}>
            <Link className="adm-st-dash-row" to="/admin/stock?tab=alerts" aria-label={`${it.name}: ${it.condition === 'out_of_stock' ? 'out of stock' : `${it.remaining} left`}`}>
              <span className="adm-low-thumb"><SafeImage src={it.image} style={{ objectFit: 'contain', width: 50, height: 50 }} fallback={<ProductThumb kind={it.thumb} size={50} />} /></span>
              <div className="adm-low-text">
                <strong>{it.name}</strong>
                <span>{it.variant || `Threshold: ${it.threshold}`}</span>
              </div>
              {it.condition === 'out_of_stock' ? <span className="adm-badge-red">Out of stock</span> : <span className="adm-badge-amber">{it.remaining} Left</span>}
            </Link>
          </li>
        ))}
        {items.length === 0 && (error
          ? <li className="adm-empty adm-st-dash-error" role="alert"><CircleAlert size={18} aria-hidden="true" /> {error}</li>
          : total === null ? <li className="adm-empty">Alerts are unavailable right now.</li>
          : <li className="adm-empty">No low-stock products. Everything is above its threshold.</li>)}
      </ul>
    </section>
  )
}
