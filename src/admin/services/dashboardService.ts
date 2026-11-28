import type { DashboardOverviewData, LowStockItem, ProductThumbKind } from '../types/dashboard'
import type { ProductCategory } from '../types/products'
import { statusOf } from '../types/stock'
import { getAlerts, getInventory } from './stockService'

const monthLabel = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' })

/** Empty overview for the current month. Contains no business data, only the period being shown. */
export function emptyDashboardOverview(now: Date = new Date()): DashboardOverviewData {
  const first = new Date(now.getFullYear(), now.getMonth(), 1)
  return {
    periodLabel: monthLabel.format(first),
    summary: {
      totalProducts: null,
      productsAddedThisMonth: null,
      inStock: null,
      lowStock: null,
      outOfStock: null,
      monthlyRevenueLkr: null,
      monthlyProfitLkr: null,
      revenueChangePct: null,
    },
    salesTrend: [],
    recentSales: [],
    lowStockItems: [],
    activeAlertCount: null,
  }
}

const THUMB: Record<ProductCategory, ProductThumbKind> = {
  iPhone: 'phone', iPad: 'tablet', Mac: 'laptop', AirPods: 'earbuds', 'Apple Watch': 'phone', Accessories: 'charger',
}
const message = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback)

/**
 * Overview data. Stock figures and low-stock alerts come from Supabase (the same inventory the Stock Management page uses).
 * Sales, revenue and profit are not connected yet and stay empty. A stock failure never blocks the rest of the page.
 * TODO (Supabase): monthly shop revenue, monthly profit and recent shop sales.
 */
export async function getDashboardOverview(): Promise<DashboardOverviewData> {
  const data = emptyDashboardOverview()
  const [inventory, alerts] = await Promise.allSettled([getInventory(), getAlerts('active', 100)])

  if (inventory.status === 'fulfilled') {
    const items = inventory.value
    const state = items.map((i) => statusOf(i.quantity, i.threshold))
    data.summary.totalProducts = items.length
    data.summary.inStock = state.filter((s) => s !== 'out').length   // available products, low-stock ones included
    data.summary.lowStock = state.filter((s) => s === 'low').length
    data.summary.outOfStock = state.filter((s) => s === 'out').length
  } else {
    data.stockError = message(inventory.reason, 'Stock data could not be loaded.')
  }

  if (alerts.status === 'fulfilled') {
    data.activeAlertCount = alerts.value.length
    data.lowStockItems = alerts.value.slice(0, 5).map((a): LowStockItem => ({
      productId: a.id, name: a.name, variant: a.label, remaining: a.quantity, threshold: a.threshold, condition: a.condition,
      image: a.image, thumb: THUMB[a.category as ProductCategory] ?? 'charger',
    }))
  } else {
    data.stockError = data.stockError ?? message(alerts.reason, 'Stock alerts could not be loaded.')
  }
  return data
}
