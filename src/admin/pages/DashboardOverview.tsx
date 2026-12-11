import { useEffect, useState } from 'react'
import { AlertTriangle, Coins, Layers, ShoppingBag } from 'lucide-react'
import type { DashboardOverviewData } from '../types/dashboard'
import { getDashboardOverview } from '../services/dashboardService'
import { formatLkr } from '../format'
import AdminLayout from '../components/AdminLayout'
import AdminGate from '../components/AdminGate'
import SummaryCard from '../components/SummaryCard'
import SalesProfitChart from '../components/SalesProfitChart'
import StockStatusCard from '../components/StockStatusCard'
import RecentSalesTable from '../components/RecentSalesTable'
import LowStockAlerts from '../components/LowStockAlerts'
import { STOCK_CHANGED_EVENT } from '../lib/stockEvents'
import '../admin.css'

export default function DashboardOverview() {
  const [data, setData] = useState<DashboardOverviewData | null>(null)

  useEffect(() => {
    let alive = true
    const load = () => { getDashboardOverview().then((d) => { if (alive) setData(d) }) }
    load()
    window.addEventListener(STOCK_CHANGED_EVENT, load)
    return () => { alive = false; window.removeEventListener(STOCK_CHANGED_EVENT, load) }
  }, [])

  const s = data?.summary
  const dash = (n: number | null) => (n === null ? '—' : String(n))
  const pctInStock = s && s.totalProducts && s.inStock !== null ? Math.round((s.inStock / s.totalProducts) * 100) : null

  return (
    <AdminGate>
      <AdminLayout>
      {!data || !s ? (
        <div role="status" aria-label="Loading overview">
          <div className="adm-stats adm-sk-stats">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="adm-card adm-sk-card"><span className="adm-sk" /><div className="adm-sk-lines"><span className="adm-sk" style={{ height: 14, width: '60%' }} /><span className="adm-sk" style={{ height: 26, width: '80%' }} /><span className="adm-sk" style={{ height: 12, width: '45%' }} /></div></div>
            ))}
          </div>
          <div className="adm-row adm-row-a adm-sk-row" style={{ marginTop: 20 }}>
            <div className="adm-card adm-sk-wide"><span className="adm-sk" style={{ height: '100%', minHeight: 300, borderRadius: 18 }} /></div>
            <div className="adm-card adm-sk-wide"><span className="adm-sk" style={{ height: '100%', minHeight: 300, borderRadius: 18 }} /></div>
          </div>
        </div>
      ) : (
        <>
          <div className="adm-stats">
            <SummaryCard tone="gold" icon={ShoppingBag} label="Total Products" value={dash(s.totalProducts)}
              note={s.productsAddedThisMonth === null ? '—' : `+${s.productsAddedThisMonth} this month`} />
            <SummaryCard tone="green" icon={Layers} label="In Stock" value={dash(s.inStock)}
              note={pctInStock === null ? '—' : `${pctInStock}% of total`} />
            <SummaryCard tone="red" icon={AlertTriangle} label="Out of Stock" value={dash(s.outOfStock)}
              note={s.outOfStock === null ? '—' : s.outOfStock > 0 ? 'Need Reorder' : 'None'} />
            <SummaryCard tone="gold" icon={Coins} label="Monthly Sales" value={s.monthlyRevenueLkr === null ? 'LKR —' : formatLkr(s.monthlyRevenueLkr)}
              note={s.monthlyRevenueLkr === null ? '—' : s.revenueChangePct === null ? 'No previous month data' : `${s.revenueChangePct >= 0 ? '+' : ''}${s.revenueChangePct}% vs last month`} />
          </div>

          <div className="adm-row adm-row-a">
            <SalesProfitChart periodLabel={data.periodLabel} points={data.salesTrend} totalRevenue={s.monthlyRevenueLkr} totalProfit={s.monthlyProfitLkr} />
            <StockStatusCard inStock={s.inStock} lowStock={s.lowStock} outOfStock={s.outOfStock} />
          </div>

          <div className="adm-row adm-row-b">
            <RecentSalesTable sales={data.recentSales} />
            <LowStockAlerts items={data.lowStockItems} total={data.activeAlertCount} error={data.stockError} />
          </div>
        </>
      )}
      </AdminLayout>
    </AdminGate>
  )
}
