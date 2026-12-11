/** `inStock` = all available products (includes low-stock ones), so inStock + outOfStock = total products. */
interface Props { inStock: number | null; lowStock: number | null; outOfStock: number | null }

const R = 62, C = 2 * Math.PI * R

export default function StockStatusCard({ inStock, lowStock, outOfStock }: Props) {
  const hasData = inStock !== null && lowStock !== null && outOfStock !== null
  const healthy = hasData ? Math.max(inStock - lowStock, 0) : null
  const total = hasData ? inStock + outOfStock : 0
  const pct = (n: number | null) => (n !== null && total ? (n / total) * 100 : 0)
  const rows = [
    { key: 'in', label: 'In Stock', value: healthy, color: '#35C779' },
    { key: 'low', label: 'Low Stock', value: lowStock, color: '#F2B94B' },
    { key: 'out', label: 'Out of Stock', value: outOfStock, color: '#F06464' },
  ]
  let offset = 0
  const GAP = 1.2
  const segs = hasData
    ? rows.map((r) => {
        const len = ((r.value ?? 0) / (total || 1)) * C
        const seg = { ...r, len: Math.max(len - GAP, 0), offset }
        offset += len
        return seg
      })
    : []

  return (
    <section className="adm-card adm-stock-card" aria-labelledby="stock-title">
      <h2 id="stock-title">Stock Status</h2>
      <div className="adm-stock-body">
        <div className="adm-donut">
          <svg viewBox="0 0 160 160" role="img" aria-label={hasData ? rows.map((r) => `${r.label}: ${r.value}`).join(', ') : 'No stock data available'}>
            <circle cx="80" cy="80" r={R} fill="none" stroke="#202326" strokeWidth="14" />
            {segs.map((s) => (
              <circle key={s.key} className="adm-seg" cx="80" cy="80" r={R} fill="none" stroke={s.color} strokeWidth="14"
                strokeDasharray={`${s.len} ${C - s.len}`} strokeDashoffset={-s.offset} transform="rotate(-90 80 80)" />
            ))}
          </svg>
          <div className="adm-donut-label"><strong>{hasData ? `${Math.round(pct(inStock))}%` : '—'}</strong><span>Available</span></div>
        </div>
        <ul className="adm-legend">
          {rows.map((r) => (
            <li key={r.key}>
              <span className="adm-dot" style={{ background: r.color }} aria-hidden="true" />
              <span className="adm-legend-label">{r.label}</span>
              <span className="adm-legend-val">{r.value === null ? '—' : r.value}</span>
              <span className="adm-legend-pct">{r.value === null ? '' : `${pct(r.value).toFixed(0)}%`}</span>
            </li>
          ))}
        </ul>
      </div>
      {!hasData && <p className="adm-empty">Stock information will appear when inventory data is available.</p>}
    </section>
  )
}
