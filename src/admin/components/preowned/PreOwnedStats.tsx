import { BatteryMedium, Layers, ShoppingBag, Smartphone, Tag } from 'lucide-react'
import { formatLkr } from '../../format'

export interface PhoneStats {
  total: number
  inStock: number
  sold: number
  /** Average over in-stock phones that have a recorded battery health; null when none. */
  avgBattery: number | null
  /** Average selling price of in-stock phones; null when none. */
  avgPrice: number | null
}

/** `null` stats = still loading. */
export default function PreOwnedStats({ stats }: { stats: PhoneStats | null }) {
  const n = (v: number | undefined) => (stats ? String(v ?? 0) : '—')
  return (
    <div className="adm-po-stats">
      <div className="adm-po-stat gold"><span className="adm-po-icon"><Smartphone size={30} aria-hidden="true" /></span><div><small>Total Phones</small><strong>{n(stats?.total)}</strong></div></div>
      <div className="adm-po-stat green"><span className="adm-po-icon"><Layers size={30} aria-hidden="true" /></span><div><small>In Stock</small><strong>{n(stats?.inStock)}</strong></div></div>
      <div className="adm-po-stat"><span className="adm-po-icon"><ShoppingBag size={30} aria-hidden="true" /></span><div><small>Sold</small><strong>{n(stats?.sold)}</strong></div></div>
      <div className="adm-po-stat blue"><span className="adm-po-icon"><BatteryMedium size={30} aria-hidden="true" /></span><div><small>Avg. Battery Health</small><strong>{stats?.avgBattery == null ? '—' : `${Math.round(stats.avgBattery)}%`}</strong></div></div>
      <div className="adm-po-stat gold"><span className="adm-po-icon"><Tag size={30} aria-hidden="true" /></span><div><small>Avg. Price</small><strong className="price">{stats?.avgPrice == null ? '—' : formatLkr(Math.round(stats.avgPrice))}</strong></div></div>
    </div>
  )
}
