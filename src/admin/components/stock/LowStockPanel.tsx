import { AlertTriangle, ArrowRight, CircleAlert } from 'lucide-react'
import type { StockAlert } from '../../types/stock'
import { Thumb } from './StockBits'
import type { ProductCategory } from '../../types/products'

interface Props {
  /** `null` = loading. */
  alerts: StockAlert[] | null
  error: string
  limit?: number
  onViewAll: () => void
  onRetry: () => void
  onAdjust: (alert: StockAlert) => void
}

/** Right-hand “Low Stock Alerts” card. Rows come from the real stock_alerts table. */
export default function LowStockPanel({ alerts, error, limit = 3, onViewAll, onRetry, onAdjust }: Props) {
  return (
    <section className="adm-card adm-st-side" aria-labelledby="st-low-title">
      <div className="adm-card-head">
        <h2 id="st-low-title"><AlertTriangle size={20} aria-hidden="true" /> Low Stock Alerts {alerts && alerts.length > 0 && <span className="adm-st-count-badge">{alerts.length}</span>}</h2>
        <button type="button" className="adm-link adm-st-link" onClick={onViewAll}>View All <ArrowRight size={16} aria-hidden="true" /></button>
      </div>
      {error ? (
        <div className="adm-st-side-msg" role="alert"><CircleAlert size={22} aria-hidden="true" /><span>{error}</span><button type="button" className="adm-link-btn" onClick={onRetry}>Retry</button></div>
      ) : alerts === null ? (
        <ul className="adm-st-side-list" aria-busy="true">{[0, 1, 2].map((n) => <li key={n}><span className="adm-skel round" /><span className="adm-skel line" /></li>)}</ul>
      ) : alerts.length === 0 ? (
        <p className="adm-st-side-msg">No products are low or out of stock.</p>
      ) : (
        <ul className="adm-st-side-list">
          {alerts.slice(0, limit).map((a) => (
            <li key={a.id}>
              <button type="button" className="adm-st-side-row" onClick={() => onAdjust(a)} aria-label={`Adjust stock for ${a.name} ${a.label}`}>
                <Thumb src={a.image} category={a.category as ProductCategory} />
                <span className="adm-st-side-text">
                  <strong>{a.name}{a.label ? ` (${a.label.split(' • ')[0]})` : ''}</strong>
                  <small>{a.condition === 'out_of_stock' ? 'Out of stock' : `Only ${a.quantity} left (threshold: ${a.threshold})`}</small>
                </span>
                <span className={`adm-st-chip ${a.condition === 'out_of_stock' ? 'out' : 'low'}`}>{a.quantity} in stock</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
