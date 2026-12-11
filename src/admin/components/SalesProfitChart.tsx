import { useId, useMemo, useState } from 'react'
import { TrendingUp } from 'lucide-react'
import type { SalesTrendPoint } from '../types/dashboard'
import { formatCompact, formatLkr, formatShortDate } from '../format'
import { Coins } from 'lucide-react'

type Metric = 'revenue' | 'profit'
interface Props { periodLabel: string; points: SalesTrendPoint[]; totalRevenue: number | null; totalProfit: number | null }

const W = 720, H = 250, PAD = { l: 52, r: 24, t: 12, b: 28 }

function niceMax(v: number): number {
  const pow = 10 ** Math.floor(Math.log10(v || 1))
  const n = v / pow
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10
  return step * pow
}

/** Smooth path through points (Catmull-Rom -> cubic bezier). */
function smoothPath(pts: [number, number][]): string {
  if (pts.length < 2) return ''
  let d = `M${pts[0][0]},${pts[0][1]}`
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] ?? p2
    const c1x = p1[0] + (p2[0] - p0[0]) / 6, c1y = p1[1] + (p2[1] - p0[1]) / 6
    const c2x = p2[0] - (p3[0] - p1[0]) / 6, c2y = p2[1] - (p3[1] - p1[1]) / 6
    d += ` C${c1x},${c1y} ${c2x},${c2y} ${p2[0]},${p2[1]}`
  }
  return d
}

export default function SalesProfitChart({ periodLabel, points, totalRevenue, totalProfit }: Props) {
  const [metric, setMetric] = useState<Metric>('revenue')
  const gid = useId().replace(/:/g, '')

  const chart = useMemo(() => {
    const values = points.map((p) => (metric === 'revenue' ? p.revenueLkr : p.profitLkr))
    const hasData = values.length > 0
    const max = hasData ? niceMax(Math.max(...values, 1)) : 1
    const iw = W - PAD.l - PAD.r, ih = H - PAD.t - PAD.b
    const xy: [number, number][] = values.map((v, i) => [
      PAD.l + (points.length > 1 ? (i / (points.length - 1)) * iw : 0),
      PAD.t + ih - (v / max) * ih,
    ])
    const line = smoothPath(xy)
    const last = xy.length ? xy[xy.length - 1] : null
    const area = last ? `${line} L${last[0]},${PAD.t + ih} L${xy[0][0]},${PAD.t + ih} Z` : ''
    const yTicks = [0, 0.2, 0.4, 0.6, 0.8, 1].map((f) => ({ v: max * f, y: PAD.t + ih - f * ih }))
    const xTicks = points
      .map((p, i) => ({ i, p }))
      .filter(({ i }) => i === 0 || (i + 1) % 5 === 0 || i === points.length - 1)
      .filter(({ i }) => i === 0 || i === points.length - 1 || points.length - 1 - i >= 3)
      .map(({ i, p }) => ({ x: xy[i][0], label: formatShortDate(p.date) }))
    return { line, area, last, yTicks, xTicks, hasData }
  }, [points, metric])

  return (
    <section className="adm-card adm-chart-card" aria-labelledby="sales-chart-title">
      <div className="adm-card-head">
        <div>
          <h2 id="sales-chart-title">Sales &amp; Profit Summary</h2>
          <p>Shop sales (manual records) – {periodLabel}</p>
        </div>
        <div className="adm-toggle" role="group" aria-label="Chart metric">
          <button type="button" className={metric === 'revenue' ? 'is-on' : ''} aria-pressed={metric === 'revenue'} onClick={() => setMetric('revenue')}>Revenue</button>
          <button type="button" className={metric === 'profit' ? 'is-on' : ''} aria-pressed={metric === 'profit'} onClick={() => setMetric('profit')}>Profit</button>
        </div>
      </div>

      <div className="adm-chart-body">
        <div className="adm-chart-totals">
          <div className="adm-total gold">
            <span className="adm-total-icon"><Coins size={26} aria-hidden="true" /></span>
            <div><small>Total Revenue</small><strong>{totalRevenue === null ? 'LKR —' : formatLkr(totalRevenue)}</strong></div>
          </div>
          <div className="adm-total green">
            <span className="adm-total-icon"><TrendingUp size={26} aria-hidden="true" /></span>
            <div><small>Total Profit</small><strong>{totalProfit === null ? 'LKR —' : formatLkr(totalProfit)}</strong></div>
          </div>
        </div>

        <div className="adm-chart-plot">
          <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Cumulative ${metric} in LKR for ${periodLabel}`}>
            <defs>
              <linearGradient id={`${gid}-fill`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#D5AE42" stopOpacity="0.45" />
                <stop offset="100%" stopColor="#D5AE42" stopOpacity="0.03" />
              </linearGradient>
            </defs>
            {chart.yTicks.map((t) => (
              <g key={t.y}>
                <line x1={PAD.l} x2={W - PAD.r} y1={t.y} y2={t.y} stroke="#ffffff" strokeOpacity="0.06" />
                <text x={PAD.l - 10} y={t.y + 4} textAnchor="end" className="adm-axis">{chart.hasData ? (t.v === 0 ? '0' : formatCompact(t.v)) : ''}</text>
              </g>
            ))}
            {chart.xTicks.map((t) => (
              <text key={t.label} x={t.x} y={H - 6} textAnchor={t.x > W - PAD.r - 20 ? 'end' : 'middle'} className="adm-axis">{t.label}</text>
            ))}
            {!chart.hasData && (
              <text x={W / 2} y={H / 2} textAnchor="middle" className="adm-axis">No sales data to display yet.</text>
            )}
            <path key={`a-${metric}`} className="adm-area" d={chart.area} fill={`url(#${gid}-fill)`} />
            <path key={`l-${metric}`} className="adm-draw" pathLength={1} d={chart.line} fill="none" stroke="#E8C76A" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
            {chart.last && <circle key={`d-${metric}`} className="adm-dot-end" cx={chart.last[0]} cy={chart.last[1]} r="5" fill="#E8C76A" stroke="#15181B" strokeWidth="2" />}
          </svg>
        </div>
      </div>
    </section>
  )
}

