import { useCallback, useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, CircleAlert, History, Search } from 'lucide-react'
import { getHistory } from '../../services/stockService'
import { ADJUSTMENT_LABEL, reasonLabel } from '../../types/stock'
import type { AdjustmentType, HistoryFilters, StockAdjustmentRecord, StockItemType } from '../../types/stock'
import { pageList } from '../products/categoryMeta'
import { TypePill, formatDateTime, signed } from './StockBits'

const PAGE_SIZE = 10
const EMPTY: HistoryFilters = { search: '', type: '', adjustment: '', from: '', to: '' }

/** Read-only audit trail from stock_adjustments. There is intentionally no edit or delete control. */
export default function StockHistoryView({ reloadKey }: { reloadKey: number }) {
  const [filters, setFilters] = useState<HistoryFilters>(EMPTY)
  const [applied, setApplied] = useState<HistoryFilters>(EMPTY)
  const [page, setPage] = useState(1)
  const [data, setData] = useState<{ rows: StockAdjustmentRecord[]; total: number } | null>(null)
  const [error, setError] = useState('')

  // Typing in the product search is debounced; the other filters apply immediately.
  useEffect(() => { const id = window.setTimeout(() => { setApplied(filters); setPage(1) }, 300); return () => window.clearTimeout(id) }, [filters])

  const load = useCallback(() => {
    setError('')
    getHistory(applied, page, PAGE_SIZE).then(setData).catch((e) => { setData(null); setError(e instanceof Error ? e.message : 'Could not load stock history.') })
  }, [applied, page])
  useEffect(() => { load() }, [load, reloadKey])

  const set = <K extends keyof HistoryFilters>(k: K, v: HistoryFilters[K]) => setFilters((f) => ({ ...f, [k]: v }))
  const filtered = JSON.stringify(applied) !== JSON.stringify(EMPTY)
  const total = data?.total ?? 0
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const from = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1

  return (
    <section className="adm-st-view">
      <div className="adm-card-head"><div><h2>Stock History</h2><p>Every stock adjustment, kept for accountability. History cannot be edited or deleted.</p></div></div>

      <div className="adm-st-hist-tools">
        <label className="adm-product-search"><Search size={18} aria-hidden="true" /><input value={filters.search} onChange={(e) => set('search', e.target.value)} placeholder="Filter by product name…" aria-label="Filter by product" /></label>
        <label className="adm-st-field"><span className="sr-only">Product type</span><select value={filters.type} onChange={(e) => set('type', e.target.value as '' | StockItemType)}><option value="">Type: All</option><option value="new">Brand New</option><option value="pre_owned">Pre-Owned</option></select></label>
        <label className="adm-st-field"><span className="sr-only">Adjustment type</span><select value={filters.adjustment} onChange={(e) => set('adjustment', e.target.value as '' | AdjustmentType)}><option value="">Adjustment: All</option><option value="increase">Increase</option><option value="decrease">Decrease</option><option value="set">Set exact</option></select></label>
        <label className="adm-st-field date"><span>From</span><input type="date" value={filters.from} max={filters.to || undefined} onChange={(e) => set('from', e.target.value)} /></label>
        <label className="adm-st-field date"><span>To</span><input type="date" value={filters.to} min={filters.from || undefined} onChange={(e) => set('to', e.target.value)} /></label>
        {filtered && <button type="button" className="adm-link-btn" onClick={() => setFilters(EMPTY)}>Clear</button>}
      </div>

      {error ? (
        <div className="adm-product-empty" role="alert"><CircleAlert size={34} aria-hidden="true" /><strong>Stock history could not be loaded</strong><span>{error}</span>
          <button type="button" className="adm-add-product secondary" onClick={load}>Try again</button></div>
      ) : data === null ? (
        <div className="adm-product-empty" role="status">Loading stock history…</div>
      ) : data.rows.length === 0 ? (
        <div className="adm-product-empty"><History size={34} aria-hidden="true" /><strong>{filtered ? 'No adjustments match these filters' : 'No stock history yet'}</strong>
          <span>{filtered ? 'Try changing or clearing the filters.' : 'Adjustments appear here after you update stock.'}</span></div>
      ) : (
        <div className="adm-st-table-card">
          <div className="adm-table-wrap">
            <table className="adm-table adm-products-table adm-st-table adm-st-history">
              <thead><tr><th>Date &amp; time</th><th>Product</th><th>Type</th><th>Adjustment</th><th className="num">Previous</th><th className="num">Change</th><th className="num">New</th><th>Reason</th><th>Reference</th><th>Notes</th><th>Owner</th></tr></thead>
              <tbody>
                {data.rows.map((r) => (
                  <tr key={r.id}>
                    <td className="nowrap">{formatDateTime(r.at)}</td>
                    <td><div className="adm-prod-name">{r.name}</div><div className="adm-prod-sub">{r.label || '—'}</div></td>
                    <td><TypePill type={r.type} /></td>
                    <td>{ADJUSTMENT_LABEL[r.adjustment]}</td>
                    <td className="num">{r.previous}</td>
                    <td className="num"><b className={`adm-st-delta ${r.change > 0 ? 'up' : r.change < 0 ? 'down' : ''}`}>{signed(r.change)}</b></td>
                    <td className="num">{r.next}</td>
                    <td>{reasonLabel(r.reason)}</td>
                    <td>{r.reference ?? '—'}</td>
                    <td className="adm-st-notes">{r.notes ?? '—'}</td>
                    <td>{r.by ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="adm-product-pagination">
            <span>Showing {from} – {Math.min(page * PAGE_SIZE, total)} of {total} adjustments</span>
            {total > PAGE_SIZE && (
              <nav aria-label="Pagination">
                <button type="button" className="adm-page-btn" disabled={page <= 1} onClick={() => setPage(page - 1)} aria-label="Previous page"><ChevronLeft size={18} /></button>
                {pageList(page, pages).map((n, i) => n === '…' ? <span key={`g${i}`} className="adm-page-gap" aria-hidden="true">…</span>
                  : <button key={n} type="button" className={`adm-page-btn${n === page ? ' on' : ''}`} aria-current={n === page ? 'page' : undefined} onClick={() => setPage(n)}>{n}</button>)}
                <button type="button" className="adm-page-btn" disabled={page >= pages} onClick={() => setPage(page + 1)} aria-label="Next page"><ChevronRight size={18} /></button>
              </nav>
            )}
          </div>
        </div>
      )}
    </section>
  )
}
