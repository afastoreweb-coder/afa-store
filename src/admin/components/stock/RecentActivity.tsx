import { ArrowRight, CircleAlert, CirclePlus, CircleMinus, PencilLine } from 'lucide-react'
import { ADJUSTMENT_LABEL } from '../../types/stock'
import type { StockAdjustmentRecord } from '../../types/stock'
import { signed, timeAgo } from './StockBits'

interface Props { records: StockAdjustmentRecord[] | null; error: string; onViewHistory: () => void; onRetry: () => void }

export default function RecentActivity({ records, error, onViewHistory, onRetry }: Props) {
  return (
    <section className="adm-card adm-st-side" aria-labelledby="st-recent-title">
      <div className="adm-card-head">
        <h2 id="st-recent-title">Recent Stock Activity</h2>
        <button type="button" className="adm-link adm-st-link" onClick={onViewHistory}>View History <ArrowRight size={16} aria-hidden="true" /></button>
      </div>
      {error ? (
        <div className="adm-st-side-msg" role="alert"><CircleAlert size={22} aria-hidden="true" /><span>{error}</span><button type="button" className="adm-link-btn" onClick={onRetry}>Retry</button></div>
      ) : records === null ? (
        <ul className="adm-st-side-list" aria-busy="true">{[0, 1, 2, 3].map((n) => <li key={n}><span className="adm-skel round" /><span className="adm-skel line" /></li>)}</ul>
      ) : records.length === 0 ? (
        <p className="adm-st-side-msg">No stock adjustments have been recorded yet.</p>
      ) : (
        <ul className="adm-st-activity">
          {records.map((r) => {
            const Icon = r.adjustment === 'set' ? PencilLine : r.change < 0 ? CircleMinus : CirclePlus
            const tone = r.change > 0 ? 'up' : r.change < 0 ? 'down' : 'flat'
            return (
              <li key={r.id}>
                <span className={`adm-st-act-icon ${tone}`}><Icon size={26} aria-hidden="true" /></span>
                <span className="adm-st-act-text"><strong>{ADJUSTMENT_LABEL[r.adjustment]}</strong><small>{r.name}{r.label ? ` (${r.label.split(' • ')[0]})` : ''}</small></span>
                <span className="adm-st-act-meta"><b className={tone}>{signed(r.change)}</b><small>{timeAgo(r.at)}</small></span>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
