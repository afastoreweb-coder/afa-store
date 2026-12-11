import type { DashboardOverviewData, SalesTrendPoint } from '../types/dashboard'

/**
 * SAMPLE DATA ONLY. These numbers are placeholders for layout purposes and are NOT real AFA STORE records.
 * Replace `getDashboardOverview` in ../services/dashboardService.ts with Supabase queries later.
 */

// Cumulative daily revenue for Nov 2026 (sample). Ends at the monthly total used in the summary.
const CUMULATIVE_REVENUE = [
  0, 90, 130, 175, 235, 230, 260, 310, 330, 370, 420, 470, 440, 480, 530, 560, 610, 600, 650, 700,
  760, 790, 830, 880, 870, 920, 1000, 1030, 1090, 1130,
]

function buildSalesTrend(): SalesTrendPoint[] {
  const finalRevenue = 4_875_000
  const max = CUMULATIVE_REVENUE[CUMULATIVE_REVENUE.length - 1]
  return CUMULATIVE_REVENUE.map((v, i) => {
    const revenueLkr = Math.round((v / max) * finalRevenue)
    return {
      date: `2026-11-${String(i + 1).padStart(2, '0')}`,
      revenueLkr,
      profitLkr: Math.round(revenueLkr * 0.2),
    }
  })
}

export const mockDashboardOverview: DashboardOverviewData = {
  periodLabel: 'November 2026',
  summary: {
    totalProducts: 142,
    productsAddedThisMonth: 6,
    inStock: 118,
    lowStock: 8,
    outOfStock: 24,
    monthlyRevenueLkr: 4_875_000,
    monthlyProfitLkr: 975_000,
    revenueChangePct: 18.4,
  },
  salesTrend: buildSalesTrend(),
  recentSales: [
    { saleId: 'S-1043', productName: 'iPhone 17 Pro', details: '256 GB • Black', quantity: 1, sellingPriceLkr: 405_000, totalLkr: 405_000, saleDate: '2026-11-30', thumb: 'phone' },
    { saleId: 'S-1042', productName: 'MacBook Air M4', details: '13" • 16 GB • 512 GB', quantity: 1, sellingPriceLkr: 599_000, totalLkr: 599_000, saleDate: '2026-11-29', thumb: 'laptop' },
    { saleId: 'S-1041', productName: 'AirPods Pro (2nd Gen)', details: 'USB-C', quantity: 2, sellingPriceLkr: 89_000, totalLkr: 178_000, saleDate: '2026-11-29', thumb: 'earbuds' },
  ],
  lowStockItems: [
    { productId: 'p-iphone-16', name: 'iPhone 16', variant: '128 GB • Black', remaining: 2, threshold: 5, condition: 'low_stock', image: null, thumb: 'phone' },
    { productId: 'p-ipad-air-m2', name: 'iPad Air (M2)', variant: '256 GB • Blue', remaining: 1, threshold: 5, condition: 'low_stock', image: null, thumb: 'tablet' },
    { productId: 'p-magsafe', name: 'MagSafe Charger', variant: 'Wireless • White', remaining: 2, threshold: 5, condition: 'low_stock', image: null, thumb: 'charger' },
  ],
  activeAlertCount: 3,
}
