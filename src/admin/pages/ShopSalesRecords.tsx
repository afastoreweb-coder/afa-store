import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { CalendarDays, Check, ChevronLeft, ChevronRight, CircleAlert, CircleCheck, Download, Package, Plus, Search, ShoppingCart, TrendingUp, X } from 'lucide-react'
import AdminLayout from '../components/AdminLayout'
import AdminGate from '../components/AdminGate'
import { getInventory } from '../services/stockService'
import * as sales from '../services/shopSalesService'
import { notifyStockChanged } from '../lib/stockEvents'
import type { InventoryItem } from '../types/stock'
import type { ShopSale, ShopSalesSummary } from '../types/shopSales'
import MonthlySalesSummary from '../components/MonthlySalesSummary'
import '../admin.css'
import '../stock.css'
import './shop-sales.css'

type Tab = 'records' | 'summary'
const money = sales.formatSaleLkr
const dayStart = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).toISOString()
const nextDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).toISOString()
const dateTimeLabel = (s: string) => new Intl.DateTimeFormat('en-LK', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(s))
function ShopSalesContent() {
  const [params, setParams] = useSearchParams()
  const tab: Tab = params.get('tab') === 'summary' ? 'summary' : 'records'
  const setTab = (next: Tab) => setParams(next === 'records' ? {} : { tab: next }, { replace: true })
  const [inventory, setInventory] = useState<InventoryItem[]>([])
  const [rows, setRows] = useState<ShopSale[]>([])
  const [summary, setSummary] = useState<ShopSalesSummary>({ totalRevenue: 0, unitsSold: 0, averageSale: 0, salesCount: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [period, setPeriod] = useState('month')
  const [formOpen, setFormOpen] = useState(false)
  const [productId, setProductId] = useState('')
  const [quantity, setQuantity] = useState(1)
  const [price, setPrice] = useState('')
  const [purchaseCost, setPurchaseCost] = useState('')
  const [customer, setCustomer] = useState('')
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState('')
  const [formError, setFormError] = useState('')
  const pageSize = 8
  const [editing, setEditing] = useState<ShopSale | null>(null)
  const [cPrice, setCPrice] = useState('')
  const [cCost, setCCost] = useState('')
  const [cCustomer, setCCustomer] = useState('')
  const [cNotes, setCNotes] = useState('')
  const [cSaving, setCSaving] = useState(false)
  const [cError, setCError] = useState('')
  const selected = inventory.find(i => i.key === productId)
  const range = useMemo(() => {
    const now = new Date()
    if (period === 'month') return sales.localMonthRange(now)
    if (period === '40days') return sales.last40DaysRange(now)
    const start = new Date(now.getFullYear(), now.getMonth(), 1)
    return { from: dayStart(start), to: nextDay(now) }
  }, [period])
  useEffect(() => {
    getInventory().then(setInventory).catch(e => setFormError(e instanceof Error ? e.message : 'Could not load inventory for the sale form.'))
  }, [])
  const load = useCallback(async () => {
    setLoading(true); setError('')
    try {
      const [result, sums] = await Promise.all([
        sales.getShopSales(range.from, range.to, page, pageSize, search),
        sales.getShopSalesSummary(range.from, range.to),
      ])
      setRows(result.rows); setTotal(result.total); setSummary(sums)
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to load shop sales.') }
    finally { setLoading(false) }
  }, [range.from, range.to, page, search])
  useEffect(() => { void load() }, [load])
  const submit = async () => {
    setFormError('')
    if (!selected) return setFormError('Choose a product.')
    if (!Number.isInteger(quantity) || quantity < 1) return setFormError('Quantity must be at least 1.')
    if (quantity > selected.quantity) return setFormError(`Only ${selected.quantity} unit(s) are currently in stock.`)
    const unitPrice = Number(price)
    if (!Number.isFinite(unitPrice) || unitPrice <= 0) return setFormError('Enter a valid selling price.')
    setSaving(true)
    try {
      const unitPurchaseCost = Number(purchaseCost)
      if (!Number.isFinite(unitPurchaseCost) || unitPurchaseCost < 0) throw new Error('Enter a valid unit purchase cost. Use 0 only if the item was genuinely free.')
      await sales.recordShopSale({ item: selected, quantity, unitPrice, unitPurchaseCost, customer, notes })
      setFormOpen(false); setProductId(''); setQuantity(1); setPrice(''); setPurchaseCost(''); setCustomer(''); setNotes('')
      setNotice('Shop sale recorded and stock updated successfully.')
      notifyStockChanged()
      const refreshedInventory = await getInventory()
      setInventory(refreshedInventory)
      await load()
    } catch (e) { setFormError(e instanceof Error ? e.message : 'Could not record this sale.') }
    finally { setSaving(false) }
  }
  const openCorrection = (sale: ShopSale) => {
    setEditing(sale); setCPrice(String(sale.unitPrice)); setCCost(sale.unitPurchaseCost == null ? '' : String(sale.unitPurchaseCost))
    setCCustomer(sale.customer ?? ''); setCNotes(sale.notes ?? ''); setCError('')
  }
  const submitCorrection = async () => {
    if (!editing) return
    const unitPrice = Number(cPrice), unitPurchaseCost = Number(cCost)
    if (!Number.isFinite(unitPrice) || unitPrice <= 0) return setCError('Enter a valid selling price.')
    if (cCost.trim() === '' || !Number.isFinite(unitPurchaseCost) || unitPurchaseCost < 0) return setCError('Enter a valid unit purchase cost.')
    setCSaving(true); setCError('')
    try {
      await sales.correctShopSale(editing.id, { unitPrice, unitPurchaseCost, customer: cCustomer, notes: cNotes })
      setEditing(null); setNotice('Sale corrected.'); await load()
    } catch (e) { setCError(e instanceof Error ? e.message : 'Could not correct this sale.') }
    finally { setCSaving(false) }
  }
  const cancelSale = async (sale: ShopSale) => {
    const reason = window.prompt(`Cancel sale ${sale.invoiceNo}?\n\nThe ${sale.quantity} unit(s) will be returned to stock and the sale will no longer count in totals.\nOptional reason (leave empty for none):`)
    if (reason === null) return
    setError('')
    try {
      await sales.cancelShopSale(sale.id, reason)
      setNotice('Sale cancelled and stock returned.')
      notifyStockChanged()
      setInventory(await getInventory())
      await load()
    } catch (e) { setNotice(''); setError(e instanceof Error ? e.message : 'Could not cancel this sale.') }
  }
  const exportCsv = () => {
    const quote = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`
    const lines = [['Invoice No.','Date & Time','Product','Category','Qty','Unit Price (LKR)','Total Amount (LKR)','Customer','Notes','Status'], ...rows.map(r => [r.invoiceNo,r.soldAt,r.productName + ' ' + r.productLabel,r.category,r.quantity,r.unitPrice,r.totalAmount,r.customer,r.notes,r.status])]
    const csv = lines.map(line => line.map(quote).join(',')).join('\r\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'afa-shop-sales.csv'; a.click(); URL.revokeObjectURL(url)
  }
  return <div className="adm-products afa-sales">
    <div className="afa-sales-heading"><div><h2>Shop Sales Records <span>Physical Store Sales</span></h2><p>Record and manage in-store sales, track revenue and product movement.</p></div><button className="afa-primary afa-add-shop-sale" onClick={() => { setFormOpen(true); setNotice('') }}><Plus size={18}/> Add Shop Sale</button></div>
    <div className="afa-sales-stats">
      <article><span className="afa-stat-icon gold"><ShoppingCart/></span><div><small>Total Sales ({period === 'month' ? 'This Month' : 'Selected Period'})</small><strong>{money(summary.totalRevenue)}</strong></div></article>
      <article><span className="afa-stat-icon gold"><Package/></span><div><small>Units Sold</small><strong>{summary.unitsSold}</strong></div></article>
      <article><span className="afa-stat-icon gold"><TrendingUp/></span><div><small>Average Sale Value</small><strong>{money(summary.averageSale)}</strong></div></article>
      <article><span className="afa-stat-icon green"><CalendarDays/></span><div><small>Sales Transactions</small><strong>{summary.salesCount}</strong></div></article>
    </div>
    {notice && <div className="afa-sales-notice"><CircleCheck size={18}/>{notice}<button onClick={() => setNotice('')}><X size={16}/></button></div>}
    <div className="afa-sales-tabs"><button className={tab === 'records' ? 'active' : ''} onClick={() => setTab('records')}>▤ Sales Records</button><button className={tab === 'summary' ? 'active' : ''} onClick={() => setTab('summary')}>▥ Monthly Summary</button></div>
    {tab === 'records' ? <section className="afa-sales-table-card">
      <div className="afa-sales-toolbar"><label><Search size={17}/><input value={search} onChange={e => { setSearch(e.target.value); setPage(1) }} placeholder="Search by invoice no., product or customer…"/></label><select value={period} onChange={e => { setPeriod(e.target.value); setPage(1) }}><option value="month">This Month</option><option value="40days">Last 40 Days</option></select><button onClick={exportCsv} disabled={!rows.length}><Download size={16}/> Export</button></div>
      {error ? <div className="afa-empty"><CircleAlert/>{error}<button onClick={() => void load()}>Retry</button></div> : loading ? <div className="afa-empty">Loading sales records…</div> : !rows.length ? <div className="afa-empty">No physical shop sales recorded for this period yet.</div> : <div className="afa-table-wrap"><table><thead><tr><th>Invoice No.</th><th>Date &amp; Time</th><th>Product</th><th>Qty</th><th>Unit Price</th><th>Total Amount</th><th>Customer</th><th>Status</th><th>Actions</th></tr></thead><tbody>{rows.map(r => <tr key={r.id} className={r.status === 'cancelled' ? 'afa-sale-cancelled' : undefined}><td><b>{r.invoiceNo}</b></td><td>{dateTimeLabel(r.soldAt)}</td><td><strong>{r.productName}</strong><small>{r.productLabel || r.category}</small></td><td>{r.quantity}</td><td>{money(r.unitPrice)}</td><td><b>{money(r.totalAmount)}</b></td><td>{r.customer || '—'}</td><td>{r.status === 'cancelled' ? <span className="afa-sale-badge" title={r.cancelledReason ?? undefined}>Cancelled</span> : 'Completed'}</td><td>{r.status === 'cancelled' ? '—' : <span className="afa-row-actions"><button type="button" onClick={() => openCorrection(r)}>Correct</button><button type="button" className="danger" onClick={() => void cancelSale(r)}>Cancel sale</button></span>}</td></tr>)}</tbody></table></div>}
      <div className="afa-sales-pagination"><span>Showing {rows.length ? (page-1)*pageSize+1 : 0}–{Math.min(page*pageSize,total)} of {total} sales</span><div><button disabled={page <= 1} onClick={() => setPage(p => p-1)}><ChevronLeft/></button><b>{page}</b><button disabled={page*pageSize >= total} onClick={() => setPage(p => p+1)}><ChevronRight/></button></div></div>
    </section> : <MonthlySalesSummary onAddSale={() => { setFormOpen(true); setNotice('') }} />}
    {formOpen && <div className="afa-modal-backdrop"><section className="afa-sale-modal" role="dialog" aria-modal="true" aria-labelledby="afa-sale-title">
      <header><div><h3 id="afa-sale-title">Add Shop Sale</h3><p>Record a physical store sale. Stock will be deducted when saved.</p></div><button onClick={() => !saving && setFormOpen(false)}><X/></button></header>
      <div className="afa-form">
        <label>Product <i>*</i><select value={productId} onChange={e => setProductId(e.target.value)}><option value="">Select product</option>{inventory.map(i => <option key={i.key} value={i.key} disabled={i.quantity <= 0}>{i.name} {i.config ? `— ${i.config}` : ''} · ${i.quantity} in stock</option>)}</select></label>
        {selected && <div className="afa-stock-hint">Available stock: <b>{selected.quantity}</b></div>}
        <div className="afa-form-row"><label>Quantity <i>*</i><input type="number" min="1" max={selected?.quantity ?? undefined} value={quantity} onChange={e => setQuantity(Number(e.target.value))}/></label><label>Selling Price (LKR) <i>*</i><input type="number" min="0.01" step="0.01" value={price} onChange={e => setPrice(e.target.value)} placeholder="0.00"/></label></div>
        <label>Unit Purchase Cost (LKR) <i>*</i><input type="number" min="0" step="0.01" value={purchaseCost} onChange={e => setPurchaseCost(e.target.value)} placeholder="Enter cost at time of sale"/></label>
        <div className="afa-total"><span>Total Amount</span><b>{money((Number(price)||0)*quantity)}</b></div>
        <label>Customer (Optional)<input value={customer} maxLength={120} onChange={e => setCustomer(e.target.value)} placeholder="Customer name or phone number"/></label>
        <label>Sale Notes (Optional)<textarea value={notes} maxLength={200} onChange={e => setNotes(e.target.value)} placeholder="Cash sale, customer reference, etc."/></label>
        {formError && <p className="afa-form-error"><CircleAlert size={16}/>{formError}</p>}
      </div>
      <footer><button className="afa-secondary" disabled={saving} onClick={() => setFormOpen(false)}>Cancel</button><button className="afa-primary afa-record-sale" disabled={saving} onClick={() => void submit()}><Check size={17}/>{saving ? 'Recording…' : 'Record Sale'}</button></footer>
    </section></div>}
    {editing && <div className="afa-modal-backdrop"><section className="afa-sale-modal" role="dialog" aria-modal="true" aria-labelledby="afa-correct-title">
      <header><div><h3 id="afa-correct-title">Correct Sale {editing.invoiceNo}</h3><p>{editing.productName} · {editing.quantity} unit(s). To change the quantity, cancel this sale and record it again.</p></div><button onClick={() => !cSaving && setEditing(null)}><X/></button></header>
      <div className="afa-form">
        <div className="afa-form-row"><label>Selling Price (LKR) <i>*</i><input type="number" min="0" step="0.01" value={cPrice} onChange={e => setCPrice(e.target.value)}/></label><label>Unit Purchase Cost (LKR) <i>*</i><input type="number" min="0" step="0.01" value={cCost} onChange={e => setCCost(e.target.value)}/></label></div>
        <div className="afa-total"><span>Total Amount</span><b>{money((Number(cPrice)||0)*editing.quantity)}</b></div>
        <label>Customer (Optional)<input value={cCustomer} maxLength={120} onChange={e => setCCustomer(e.target.value)}/></label>
        <label>Sale Notes (Optional)<textarea value={cNotes} maxLength={200} onChange={e => setCNotes(e.target.value)}/></label>
        {cError && <p className="afa-form-error"><CircleAlert size={16}/>{cError}</p>}
      </div>
      <footer><button className="afa-secondary" disabled={cSaving} onClick={() => setEditing(null)}>Close</button><button className="afa-primary" disabled={cSaving} onClick={() => void submitCorrection()}><Check size={17}/>{cSaving ? 'Saving…' : 'Save Correction'}</button></footer>
    </section></div>}
  </div>
}
export default function ShopSalesRecords() { return <AdminLayout><AdminGate><ShopSalesContent/></AdminGate></AdminLayout> }
