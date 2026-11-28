import { requireSupabase } from '../../lib/supabase'
import type { CorrectShopSaleInput, RecordShopSaleInput, ShopSale, ShopSalesSummary } from '../types/shopSales'

type Row = Record<string, any>
const str = (v: unknown) => v == null ? '' : String(v)
function fail(error: { message: string; code?: string } | null, fallback: string): never {
  const missing = error?.code === '42P01' || error?.code === 'PGRST205' || /does not exist|schema cache/i.test(error?.message ?? '')
  throw new Error(missing ? `${error?.message ?? fallback} — run the shop sales and monthly financial migrations.` : error?.message || fallback)
}
const mapSale = (r: Row): ShopSale => ({
  id: str(r.id), invoiceNo: str(r.invoice_no), soldAt: str(r.sold_at),
  itemType: r.item_type === 'pre_owned' ? 'pre_owned' : 'new', itemId: str(r.item_id),
  productName: str(r.product_name), productLabel: str(r.product_label), category: str(r.category),
  quantity: Number(r.quantity) || 0, unitPrice: Number(r.unit_price_lkr) || 0,
  totalAmount: Number(r.total_amount_lkr) || 0, unitPurchaseCost: r.unit_purchase_cost_lkr == null ? null : Number(r.unit_purchase_cost_lkr), customer: r.customer ? str(r.customer) : null,
  notes: r.notes ? str(r.notes) : null,
  status: r.status === 'cancelled' ? 'cancelled' : 'completed',
  cancelledReason: r.cancelled_reason ? str(r.cancelled_reason) : null,
})
export async function recordShopSale(input: RecordShopSaleInput): Promise<ShopSale> {
  const { data, error } = await requireSupabase().rpc('record_shop_sale', {
    p_item_type: input.item.type, p_item_id: input.item.id, p_quantity: input.quantity,
    p_unit_price_lkr: input.unitPrice, p_unit_purchase_cost_lkr: input.unitPurchaseCost, p_customer: input.customer.trim() || null, p_notes: input.notes.trim() || null,
  })
  if (error) fail(error, 'Could not record the shop sale.')
  return mapSale(data as Row)
}
/** Cancels a sale: the units go back into stock and the sale stops counting towards revenue (migration 202611200003). */
export async function cancelShopSale(id: string, reason: string): Promise<ShopSale> {
  const { data, error } = await requireSupabase().rpc('cancel_shop_sale', { p_sale_id: id, p_reason: reason.trim() || null })
  if (error) fail(error, 'Could not cancel the sale.')
  return mapSale(data as Row)
}
/** Corrects price, purchase cost, customer and notes of a completed sale. Quantity changes need cancel + re-record. */
export async function correctShopSale(id: string, input: CorrectShopSaleInput): Promise<ShopSale> {
  const { data, error } = await requireSupabase().rpc('correct_shop_sale', {
    p_sale_id: id, p_unit_price_lkr: input.unitPrice, p_unit_purchase_cost_lkr: input.unitPurchaseCost,
    p_customer: input.customer.trim() || null, p_notes: input.notes.trim() || null,
  })
  if (error) fail(error, 'Could not correct the sale.')
  return mapSale(data as Row)
}
export async function getShopSales(from: string, to: string, page: number, pageSize: number, search = ''): Promise<{ rows: ShopSale[]; total: number }> {
  let q = requireSupabase().from('shop_sales').select('*', { count: 'exact' }).gte('sold_at', from).lt('sold_at', to)
  const term = search.trim().replace(/[%,()]/g, ' ')
  if (term) q = q.or(`invoice_no.ilike.%${term}%,product_name.ilike.%${term}%,customer.ilike.%${term}%`)
  const { data, error, count } = await q.order('sold_at', { ascending: false }).range((page - 1) * pageSize, page * pageSize - 1)
  if (error) fail(error, 'Could not load shop sales.')
  return { rows: ((data ?? []) as Row[]).map(mapSale), total: count ?? 0 }
}

/** Fetch every owner-visible sale in a selected range for analytics and complete exports. */
export async function getAllShopSales(from: string, to: string): Promise<ShopSale[]> {
  const out: ShopSale[] = []
  const pageSize = 1000
  for (let page = 0; ; page++) {
    const { data, error } = await requireSupabase().from('shop_sales').select('*')
      .gte('sold_at', from).lt('sold_at', to).order('sold_at', { ascending: true })
      .range(page * pageSize, (page + 1) * pageSize - 1)
    if (error) fail(error, 'Could not load monthly sales data.')
    const batch = ((data ?? []) as Row[]).map(mapSale)
    out.push(...batch.filter((sale) => sale.status !== 'cancelled'))   // cancelled sales never count in analytics
    if (batch.length < pageSize) break
  }
  return out
}

export async function getShopSalesSummary(from: string, to: string): Promise<ShopSalesSummary> {
  const { data, error } = await requireSupabase().rpc('shop_sales_summary', { p_from: from, p_to: to })
  if (error) fail(error, 'Could not load the sales summary.')
  const r = (data ?? {}) as Row
  return { totalRevenue: Number(r.total_revenue) || 0, unitsSold: Number(r.units_sold) || 0,
    averageSale: Number(r.average_sale) || 0, salesCount: Number(r.sales_count) || 0 }
}
export const localMonthRange = (date = new Date()) => {
  const start = new Date(date.getFullYear(), date.getMonth(), 1)
  const end = new Date(date.getFullYear(), date.getMonth() + 1, 1)
  return { from: start.toISOString(), to: end.toISOString() }
}
export const last40DaysRange = (date = new Date()) => ({
  from: new Date(date.getTime() - 40 * 86400000).toISOString(),
  to: new Date(date.getTime() + 86400000).toISOString(),
})
export const formatSaleLkr = (n: number) => `LKR ${Math.round(n).toLocaleString('en-LK')}`
