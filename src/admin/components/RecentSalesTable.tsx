import { ArrowRight } from 'lucide-react'
import type { RecentShopSale } from '../types/dashboard'
import { formatLkr, formatShortDate } from '../format'
import ProductThumb from './ProductThumb'

export default function RecentSalesTable({ sales }: { sales: RecentShopSale[] }) {
  return (
    <section className="adm-card adm-sales-card" aria-labelledby="recent-sales-title">
      <div className="adm-card-head">
        <div>
          <h2 id="recent-sales-title">Recent Shop Sales</h2>
          <p>Latest products sold at the shop</p>
        </div>
        {/* The Shop Sales Records page is not built yet, so this does not navigate. */}
        <button type="button" className="adm-link" aria-disabled="true" title="Coming soon">View All <ArrowRight size={16} aria-hidden="true" /></button>
      </div>
      <div className="adm-table-wrap">
        <table className="adm-table">
          <thead>
            <tr>
              <th scope="col">#</th><th scope="col" colSpan={2}>Product &amp; details</th>
              <th scope="col" className="num">Qty</th><th scope="col" className="num">Price</th><th scope="col" className="num">Total</th><th scope="col" className="num">Date</th>
            </tr>
          </thead>
          <tbody>
            {sales.map((s) => (
              <tr key={s.saleId}>
                <td>{s.saleId}</td>
                <td className="adm-thumb-cell"><ProductThumb kind={s.thumb} size={44} /></td>
                <td>
                  <div className="adm-prod-name">{s.productName}</div>
                  <div className="adm-prod-sub">{s.details}</div>
                </td>
                <td className="num">{s.quantity}</td>
                <td className="num">{formatLkr(s.sellingPriceLkr)}</td>
                <td className="num">{formatLkr(s.totalLkr)}</td>
                <td className="num">{formatShortDate(s.saleDate)}</td>
              </tr>
            ))}
            {sales.length === 0 && <tr><td colSpan={7} className="adm-empty">No shop sales recorded yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </section>
  )
}
