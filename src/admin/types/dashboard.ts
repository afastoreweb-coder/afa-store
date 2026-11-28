/**
 * Data contracts for the Admin Dashboard Overview.
 * A future Supabase service should return exactly these shapes, so the page itself will not need to change.
 */

/** Every figure is `null` until real data is loaded; the UI renders "—" for `null`. */
export interface DashboardSummary {
  totalProducts: number | null
  productsAddedThisMonth: number | null
  /** All available products (includes low-stock ones). */
  inStock: number | null
  lowStock: number | null
  outOfStock: number | null
  /** Physical shop revenue for the selected month, in LKR (manual records only). */
  monthlyRevenueLkr: number | null
  /** Profit based on recorded purchase costs, in LKR. */
  monthlyProfitLkr: number | null
  /** Percentage change vs the previous month. `null` when no previous-month data exists. */
  revenueChangePct: number | null
}

export interface SalesTrendPoint {
  /** ISO date, e.g. 2026-11-05 */
  date: string
  revenueLkr: number
  profitLkr: number
}

export type ProductThumbKind = 'phone' | 'tablet' | 'laptop' | 'earbuds' | 'charger'

export interface RecentShopSale {
  saleId: string
  productName: string
  details: string
  quantity: number
  sellingPriceLkr: number
  totalLkr: number
  /** ISO date */
  saleDate: string
  thumb: ProductThumbKind
}

export interface LowStockItem {
  /** stock_alerts.id */
  productId: string
  name: string
  variant: string
  remaining: number
  threshold: number
  condition: 'low_stock' | 'out_of_stock'
  /** Real product photo when the database has one; otherwise `thumb` is drawn. */
  image: string | null
  thumb: ProductThumbKind
}

export interface DashboardOverviewData {
  /** e.g. November 2026 */
  periodLabel: string
  summary: DashboardSummary
  salesTrend: SalesTrendPoint[]
  recentSales: RecentShopSale[]
  lowStockItems: LowStockItem[]
  /** Active alerts in total (the list above shows only the most urgent ones). `null` when unavailable. */
  activeAlertCount: number | null
  /** Set when stock data could not be read (not signed in as owner, table missing, database offline). */
  stockError?: string
}
