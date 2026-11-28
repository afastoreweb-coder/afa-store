/** Data contracts for the admin Stock Management module. Everything here is read from Supabase; nothing is seeded. */
import type { ProductCategory } from './products'

export type StockItemType = 'new' | 'pre_owned'
export type StockStatus = 'in' | 'low' | 'out'
export type StockTab = 'overview' | 'inventory' | 'alerts' | 'adjustment' | 'history'
export type AdjustmentType = 'increase' | 'decrease' | 'set'
export type AdjustmentReason = 'new_stock_received' | 'shop_sale' | 'damaged' | 'missing' | 'correction' | 'returned' | 'other'
export type AlertCondition = 'low_stock' | 'out_of_stock'

/** Used only when a row has no stored threshold yet. Matches the existing rule on the Products page. */
export const DEFAULT_LOW_STOCK_THRESHOLD = 5
export const NOTES_LIMIT = 200

export const ADJUSTMENT_TYPES: { id: AdjustmentType; label: string; hint: string }[] = [
  { id: 'increase', label: 'Increase Stock', hint: 'New products received' },
  { id: 'decrease', label: 'Decrease Stock', hint: 'Sold, damaged or removed' },
  { id: 'set', label: 'Set Exact Quantity', hint: 'Correct the count' },
]
export const ADJUSTMENT_LABEL: Record<AdjustmentType, string> = { increase: 'Stock increased', decrease: 'Stock decreased', set: 'Stock set' }

export const ADJUSTMENT_REASONS: { id: AdjustmentReason; label: string }[] = [
  { id: 'new_stock_received', label: 'New Stock Received' }, { id: 'shop_sale', label: 'Shop Sale' }, { id: 'damaged', label: 'Damaged Product' },
  { id: 'missing', label: 'Missing Stock' }, { id: 'correction', label: 'Stock Correction' }, { id: 'returned', label: 'Returned Product' }, { id: 'other', label: 'Other' },
]
export const reasonLabel = (id: string) => ADJUSTMENT_REASONS.find((r) => r.id === id)?.label ?? id

export interface InventoryItem {
  /** `new:<variant id>` or `pre_owned:<phone id>` — unique across both catalogues. */
  key: string
  type: StockItemType
  /** product_variants.id or pre_owned_products.id */
  id: string
  name: string
  /** Storage / configuration, e.g. "256 GB • Deep Blue". Empty when the database has none. */
  config: string
  category: ProductCategory
  sku: string
  modelNumber: string
  quantity: number
  threshold: number
  image: string | null
}

export interface StockAlert {
  id: string
  type: StockItemType
  itemId: string
  condition: AlertCondition
  status: 'active' | 'resolved'
  name: string
  label: string
  category: string
  quantity: number
  threshold: number
  openedAt: string
  resolvedAt: string | null
  updatedAt: string
  image: string | null
}

export interface StockAdjustmentRecord {
  id: string
  type: StockItemType
  itemId: string | null
  name: string
  label: string
  category: string
  adjustment: AdjustmentType
  previous: number
  change: number
  next: number
  reason: string
  reference: string | null
  notes: string | null
  by: string | null
  at: string
}

export interface HistoryFilters { search: string; type: '' | StockItemType; adjustment: '' | AdjustmentType; from: string; to: string }

export interface AdjustInput {
  type: StockItemType
  id: string
  adjustment: AdjustmentType
  quantity: number
  reason: AdjustmentReason
  reference: string
  notes: string
}

export const statusOf = (qty: number, threshold: number): StockStatus => (qty <= 0 ? 'out' : qty <= threshold ? 'low' : 'in')
export const STATUS_LABEL: Record<StockStatus, string> = { in: 'In Stock', low: 'Low Stock', out: 'Out of Stock' }
export const TYPE_LABEL: Record<StockItemType, string> = { new: 'New', pre_owned: 'Pre-Owned' }

/** Result of an adjustment, computed exactly as the database function computes it. */
export function previewAdjustment(current: number, adjustment: AdjustmentType, quantity: number | null): { next: number | null; change: number | null; error: string } {
  if (quantity === null || !Number.isInteger(quantity) || quantity < 0) return { next: null, change: null, error: '' }
  if (adjustment !== 'set' && quantity === 0) return { next: null, change: null, error: 'Enter a quantity greater than zero.' }
  const next = adjustment === 'increase' ? current + quantity : adjustment === 'decrease' ? current - quantity : quantity
  if (next < 0) return { next: null, change: null, error: `Stock cannot go below zero. Only ${current} in stock.` }
  return { next, change: next - current, error: '' }
}
