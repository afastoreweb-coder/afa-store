import { Cable, Headphones, Laptop, LayoutGrid, Smartphone, Tablet, Watch } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { ProductCategory, ProductStatus } from '../../types/products'

export const CATEGORY_ICON: Record<ProductCategory, LucideIcon> = {
  iPhone: Smartphone, Mac: Laptop, iPad: Tablet, 'Apple Watch': Watch, AirPods: Headphones, Accessories: Cable,
}
export const ALL_ICON = LayoutGrid

export const statusLabel = (s: ProductStatus) => s[0].toUpperCase() + s.slice(1)

/** 1 2 3 4 5 … 29 */
export function pageList(page: number, total: number): (number | '…')[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1)
  if (page <= 4) return [1, 2, 3, 4, 5, '…', total]
  if (page >= total - 3) return [1, '…', total - 4, total - 3, total - 2, total - 1, total]
  return [1, '…', page - 1, page, page + 1, '…', total]
}
