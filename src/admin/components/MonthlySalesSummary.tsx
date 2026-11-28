import { useCallback, useEffect, useMemo, useState } from 'react'
import { Download, FileSpreadsheet, FileText, RefreshCw, Search } from 'lucide-react'
import { getAllShopSales, formatSaleLkr } from '../services/shopSalesService'
import type { ShopSale } from '../types/shopSales'
import SalesAnalyticsCharts from './SalesAnalyticsCharts'

type Preset = 'this-month' | 'last-month' | 'last-3-months' | 'custom'
type SortKey = 'soldAt' | 'invoiceNo' | 'productName' | 'category' | 'quantity' | 'unitPrice' | 'unitPurchaseCost' | 'totalAmount' | 'totalCost' | 'profit'
const money = formatSaleLkr
const dateInput = (d: Date) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`
const startOfMonth = (d: Date) => new Date(d.getFullYear(), d.getMonth(), 1)
const endOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()+1)
const labelDateTime = (s: string) => new Intl.DateTimeFormat('en-LK',{day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'}).format(new Date(s))
const csvCell = (v: unknown) => `"${String(v ?? '').replace(/"/g,'""')}"`
const download = (name: string, body: BlobPart, type: string) => { const u=URL.createObjectURL(new Blob([body],{type})); const a=document.createElement('a'); a.href=u; a.download=name; a.click(); URL.revokeObjectURL(u) }
const costOf = (s: ShopSale) => s.unitPurchaseCost == null ? null : s.unitPurchaseCost * s.quantity
const profitOf = (s: ShopSale) => { const c=costOf(s); return c == null ? null : s.totalAmount-c }

export default function MonthlySalesSummary({ onAddSale }: { onAddSale: () => void }) {
  const [preset,setPreset]=useState<Preset>('this-month')
  const [customFrom,setCustomFrom]=useState(dateInput(startOfMonth(new Date())))
  const [customTo,setCustomTo]=useState(dateInput(new Date()))
  const [rows,setRows]=useState<ShopSale[]>([])
  const [loading,setLoading]=useState(true)
  const [error,setError]=useState('')
  const [search,setSearch]=useState('')
  const [category,setCategory]=useState('')
  const [sortKey,setSortKey]=useState<SortKey>('soldAt')
  const [sortAsc,setSortAsc]=useState(false)
  const [page,setPage]=useState(1)
  const pageSize=10
  const range=useMemo(()=>{
    const now=new Date(); let from:Date; let to:Date
    if(preset==='last-month'){ from=new Date(now.getFullYear(),now.getMonth()-1,1); to=startOfMonth(now) }
    else if(preset==='last-3-months'){ from=new Date(now.getFullYear(),now.getMonth()-2,1); to=endOfDay(now) }
    else if(preset==='custom'){ from=new Date(`${customFrom}T00:00:00`); to=new Date(`${customTo}T00:00:00`); to=endOfDay(to) }
    else { from=startOfMonth(now); to=endOfDay(now) }
    return {from:from.toISOString(),to:to.toISOString()}
  },[preset,customFrom,customTo])
  const load=useCallback(async()=>{setLoading(true);setError('');try{setRows(await getAllShopSales(range.from,range.to))}catch(e){setError(e instanceof Error?e.message:'Could not load monthly sales.')}finally{setLoading(false)}},[range.from,range.to])
  useEffect(()=>{void load()},[load])
  const categories=useMemo(()=>[...new Set(rows.map(r=>r.category||'Uncategorised'))].sort(),[rows])
  const totals=useMemo(()=>{
    const revenue=rows.reduce((n,r)=>n+r.totalAmount,0), units=rows.reduce((n,r)=>n+r.quantity,0)
    const complete=rows.filter(r=>r.unitPurchaseCost!=null)
    const cost=complete.reduce((n,r)=>n+(costOf(r)??0),0)
    const gross=revenue-cost
    return {revenue,cost,gross,units,count:rows.length,average:rows.length?revenue/rows.length:0,margin:revenue?gross/revenue*100:0,missing:rows.length-complete.length}
  },[rows])
  const filtered=useMemo(()=>{
    const term=search.trim().toLowerCase()
    const list=rows.filter(r=>(!category||r.category===category)&&(!term||[r.invoiceNo,r.productName,r.productLabel,r.category,r.customer].join(' ').toLowerCase().includes(term)))
    const val=(r:ShopSale):string|number=>sortKey==='totalCost'?(costOf(r)??-1):sortKey==='profit'?(profitOf(r)??-1):(r as any)[sortKey]??''
    return list.sort((a,b)=>{const x=val(a),y=val(b);const n=typeof x==='number'&&typeof y==='number'?x-y:String(x).localeCompare(String(y));return sortAsc?n:-n})
  },[rows,search,category,sortKey,sortAsc])
  const pageRows=filtered.slice((page-1)*pageSize,page*pageSize)
  const changeSort=(key:SortKey)=>{if(sortKey===key)setSortAsc(v=>!v);else{setSortKey(key);setSortAsc(true)}setPage(1)}
  const periodLabel=preset==='custom'?`${customFrom} to ${customTo}`:preset==='last-month'?'Last Month':preset==='last-3-months'?'Last 3 Months':'This Month'
  const recordsForExport=rows
  const exportRows=[['Invoice No','Sale Date & Time','Product','Category','Quantity','Unit Selling Price (LKR)','Unit Purchase Cost (LKR)','Total Revenue (LKR)','Total Purchase Cost (LKR)','Gross Profit (LKR)','Customer','Notes'],...recordsForExport.map(r=>[r.invoiceNo,r.soldAt,`${r.productName} ${r.productLabel}`.trim(),r.category,r.quantity,r.unitPrice,r.unitPurchaseCost??'',r.totalAmount,costOf(r)??'',profitOf(r)??'',r.customer??'',r.notes??''])]
  const exportCsv=()=>download(`afa-monthly-sales-${dateInput(new Date(range.from))}.csv`,exportRows.map(row=>row.map(csvCell).join(',')).join('\r\n'),'text/csv;charset=utf-8')
  const exportExcel=()=>{const table=`<table><thead>${exportRows.slice(0,1).map(row=>`<tr>${row.map(v=>`<th>${String(v)}</th>`).join('')}</tr>`).join('')}</thead><tbody>${exportRows.slice(1).map(row=>`<tr>${row.map(v=>`<td>${String(v??'').replace(/&/g,'&amp;').replace(/</g,'&lt;')}</td>`).join('')}</tr>`).join('')}</tbody></table>`;download(`afa-monthly-sales-${dateInput(new Date(range.from))}.xls`,`<html><head><meta charset="utf-8"></head><body><h2>AFA Store — Monthly Sales Report</h2><p>${periodLabel}</p><p>Total Revenue: ${money(totals.revenue)} | Purchase Cost: ${totals.missing?'Incomplete — legacy sales missing cost':money(totals.cost)} | Gross Profit: ${totals.missing?'Incomplete':money(totals.gross)}</p>${table}</body></html>`,'application/vnd.ms-excel;charset=utf-8')}
  const exportPdf=()=>{const w=window.open('','_blank');if(!w)return;const body=exportRows.map((r,i)=>`<tr>${r.map(v=>`<${i?'td':'th'}>${String(v??'').replace(/&/g,'&amp;').replace(/</g,'&lt;')}</${i?'td':'th'}>`).join('')}</tr>`).join('');w.document.write(`<html><head><title>AFA Store Monthly Report</title><style>body{font:12px Arial;padding:24px;color:#111}h1{font-size:20px}table{border-collapse:collapse;width:100%;font-size:9px}td,th{border:1px solid #ccc;padding:5px;text-align:left}th{background:#eee}.meta{margin:8px 0 18px}</style></head><body><h1>AFA Store — Monthly Sales Report</h1><div class="meta">${periodLabel}<br/>Revenue: ${money(totals.revenue)} | Purchase Cost: ${totals.missing?'Incomplete':money(totals.cost)} | Gross Profit: ${totals.missing?'Incomplete':money(totals.gross)} | Units: ${totals.units} | Transactions: ${totals.count}</div><table>${body}</table><script>window.onload=()=>window.print()</script></body></html>`);w.document.close()}
  const SortHead=({label,k}:{label:string;k:SortKey})=><th><button className="afa-sort-head" onClick={()=>changeSort(k)}>{label}{sortKey===k?(sortAsc?' ↑':' ↓'):''}</button></th>
  return <section className="afa-summary afa-monthly-summary">
    <div className="afa-summary-head"><div><h3>Monthly Sales Summary</h3><p>Live financial reporting from completed physical-store sales · {periodLabel}</p></div><button className="afa-primary afa-add-shop-sale" onClick={onAddSale}><span>＋</span> Add Shop Sale</button></div>
    <div className="afa-month-filters"><label>Period<select value={preset} onChange={e=>{setPreset(e.target.value as Preset);setPage(1)}}><option value="this-month">This Month</option><option value="last-month">Last Month</option><option value="last-3-months">Last 3 Months</option><option value="custom">Custom Date Range</option></select></label>{preset==='custom'&&<><label>From<input type="date" value={customFrom} max={customTo} onChange={e=>setCustomFrom(e.target.value)}/></label><label>To<input type="date" value={customTo} min={customFrom} onChange={e=>setCustomTo(e.target.value)}/></label></>}<button className="afa-report-button" onClick={exportPdf} disabled={!rows.length}><FileText size={16}/> Download PDF</button><button className="afa-report-button" onClick={exportExcel} disabled={!rows.length}><FileSpreadsheet size={16}/> Download Excel</button><button className="afa-report-button" onClick={exportCsv} disabled={!rows.length}><Download size={16}/> Download CSV</button><button className="afa-refresh-button" onClick={()=>void load()} title="Refresh"><RefreshCw size={16}/></button></div>
    {error?<div className="afa-empty">{error}<button onClick={()=>void load()}>Retry</button></div>:loading?<div className="afa-empty">Loading real sales records…</div>:!rows.length?<div className="afa-empty">No completed shop sales were found for this date range.</div>:<>
      <div className="afa-financial-grid"><article><small>Total Revenue</small><strong>{money(totals.revenue)}</strong></article><article><small>Total Purchase Cost</small><strong>{totals.missing?'Incomplete':money(totals.cost)}</strong></article><article><small>Gross Profit</small><strong className={totals.missing?'afa-incomplete':'afa-profit'}>{totals.missing?'Incomplete':money(totals.gross)}</strong></article><article><small>Units Sold</small><strong>{totals.units.toLocaleString()}</strong></article><article><small>Sales Transactions</small><strong>{totals.count.toLocaleString()}</strong></article><article><small>Average Transaction Value</small><strong>{money(totals.average)}</strong></article><article><small>Profit Margin</small><strong className={totals.missing?'afa-incomplete':'afa-profit'}>{totals.missing?'Incomplete':`${totals.margin.toFixed(1)}%`}</strong></article></div>
      {totals.missing>0&&<p className="afa-cost-warning">{totals.missing} historical sale(s) do not have a purchase-cost snapshot. Profit and margin are shown as incomplete rather than estimated. New sales capture purchase cost at the time of sale.</p>}
      <SalesAnalyticsCharts rows={rows} from={range.from} to={range.to} showProfitToggle categoryMetric="revenue"/>
      <div className="afa-month-table-head"><div><h4>Detailed Monthly Sales</h4><p>{filtered.length} matching transactions</p></div><div className="afa-month-table-tools"><label><Search size={15}/><input value={search} onChange={e=>{setSearch(e.target.value);setPage(1)}} placeholder="Search invoice or product"/></label><select value={category} onChange={e=>{setCategory(e.target.value);setPage(1)}}><option value="">All Categories</option>{categories.map(c=><option key={c}>{c}</option>)}</select></div></div>
      <div className="afa-table-wrap"><table className="afa-financial-table"><thead><tr><SortHead label="Invoice" k="invoiceNo"/><SortHead label="Date & Time" k="soldAt"/><SortHead label="Product" k="productName"/><SortHead label="Category" k="category"/><SortHead label="Qty" k="quantity"/><SortHead label="Unit Selling" k="unitPrice"/><SortHead label="Unit Cost" k="unitPurchaseCost"/><SortHead label="Revenue" k="totalAmount"/><SortHead label="Purchase Cost" k="totalCost"/><SortHead label="Gross Profit" k="profit"/></tr></thead><tbody>{pageRows.map(r=><tr key={r.id}><td>{r.invoiceNo}</td><td>{labelDateTime(r.soldAt)}</td><td>{r.productName} {r.productLabel}</td><td>{r.category}</td><td>{r.quantity}</td><td>{money(r.unitPrice)}</td><td>{r.unitPurchaseCost==null?'—':money(r.unitPurchaseCost)}</td><td>{money(r.totalAmount)}</td><td>{costOf(r)==null?'—':money(costOf(r)!)}</td><td className="afa-profit">{profitOf(r)==null?'—':money(profitOf(r)!)}</td></tr>)}</tbody></table></div>
      <div className="afa-sales-pagination"><span>Showing {filtered.length?(page-1)*pageSize+1:0}–{Math.min(page*pageSize,filtered.length)} of {filtered.length}</span><div><button disabled={page<=1} onClick={()=>setPage(v=>v-1)}>‹</button><b>{page}</b><button disabled={page*pageSize>=filtered.length} onClick={()=>setPage(v=>v+1)}>›</button></div></div>
    </>}
  </section>
}
