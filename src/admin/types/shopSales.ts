import type { InventoryItem } from './stock'

export interface ShopSale {
  id: string
  invoiceNo: string
  soldAt: string
  itemType: 'new' | 'pre_owned'
  itemId: string
  productName: string
  productLabel: string
  category: string
  quantity: number
  unitPrice: number
  totalAmount: number
  /** Historical per-unit purchase cost captured at sale time; null for legacy sales. */
  unitPurchaseCost: number | null
  customer: string | null
  notes: string | null
  /** 'cancelled' sales stay visible in the records but never count towards totals. Older databases without the column read as 'completed'. */
  status: 'completed' | 'cancelled'
  cancelledReason: string | null
}
export interface CorrectShopSaleInput {
  unitPrice: number
  unitPurchaseCost: number
  customer: string
  notes: string
}
export interface RecordShopSaleInput {
  item: InventoryItem
  quantity: number
  unitPrice: number
  unitPurchaseCost: number
  customer: string
  notes: string
}
export interface ShopSalesSummary {
  totalRevenue: number
  unitsSold: number
  averageSale: number
  salesCount: number
}
