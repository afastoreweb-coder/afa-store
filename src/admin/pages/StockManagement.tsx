import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AlertTriangle, ArrowRight, ChevronDown, CircleAlert, CircleCheck, Clock, Grid2X2, List, PackageX, Plus, Search, ArrowLeftRight, Boxes, X, ClipboardList } from 'lucide-react'
import AdminLayout from '../components/AdminLayout'
import AdminGate from '../components/AdminGate'
import StockStats from '../components/stock/StockStats'
import StockTable from '../components/stock/StockTable'
import type { StockAction } from '../components/stock/StockTable'
import AdjustStockModal from '../components/stock/AdjustStockModal'
import ThresholdDialog from '../components/stock/ThresholdDialog'
import LowStockPanel from '../components/stock/LowStockPanel'
import RecentActivity from '../components/stock/RecentActivity'
import StockAlertsView from '../components/stock/StockAlertsView'
import StockHistoryView from '../components/stock/StockHistoryView'
import * as service from '../services/stockService'
import { notifyStockChanged } from '../lib/stockEvents'
import { PRODUCT_CATEGORIES } from '../types/products'
import { ADJUSTMENT_TYPES, ADJUSTMENT_LABEL, statusOf } from '../types/stock'
import type { AdjustInput, AdjustmentType, InventoryItem, StockAdjustmentRecord, StockAlert, StockStatus, StockTab } from '../types/stock'
import '../admin.css'
import '../stock.css'

const TABS: { id: StockTab; label: string; icon: typeof Boxes }[] = [
  { id: 'overview', label: 'Stock Overview', icon: Boxes }, { id: 'inventory', label: 'All Inventory', icon: ClipboardList },
  { id: 'alerts', label: 'Low Stock Alerts', icon: AlertTriangle }, { id: 'adjustment', label: 'Stock Adjustment', icon: ArrowLeftRight },
  { id: 'history', label: 'Stock History', icon: Clock },
]
const isTab = (v: string | null): v is StockTab => TABS.some((t) => t.id === v)

type Notice = { kind: 'ok' | 'error'; text: string } | null
type Dialog = { type: 'adjust'; item: InventoryItem | null; adjustment: AdjustmentType } | { type: 'threshold'; item: InventoryItem } | null

function FilterSelect({ label, value, shown, onChange, children }: { label: string; value: string; shown: string; onChange: (v: string) => void; children: ReactNode }) {
  return (
    <label className="adm-select">
      <span className="sr-only">{label}</span>
      <span className="adm-select-face" aria-hidden="true">{label}: <b>{shown}</b></span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>{children}</select>
      <ChevronDown size={18} aria-hidden="true" />
    </label>
  )
}

const label = (i: InventoryItem) => [i.name, i.config.split(' • ')[0]].filter(Boolean).join(' ')

function StockContent() {
  const [params, setParams] = useSearchParams()
  const tab: StockTab = isTab(params.get('tab')) ? (params.get('tab') as StockTab) : 'overview'
  const setTab = (t: StockTab) => setParams(t === 'overview' ? {} : { tab: t }, { replace: true })

  const [items, setItems] = useState<InventoryItem[] | null>(null)
  const [loadError, setLoadError] = useState('')
  const [alerts, setAlerts] = useState<StockAlert[] | null>(null)
  const [alertsError, setAlertsError] = useState('')
  const [activity, setActivity] = useState<StockAdjustmentRecord[] | null>(null)
  const [activityError, setActivityError] = useState('')
  const [netChange, setNetChange] = useState<number | null>(null)
  const [reloadKey, setReloadKey] = useState(0)

  const [search, setSearch] = useState('')
  const [type, setType] = useState('')
  const [category, setCategory] = useState('')
  const [stock, setStock] = useState<'' | StockStatus>('')
  const [view, setView] = useState<'list' | 'grid'>('list')
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<string[]>([])
  const [notice, setNotice] = useState<Notice>(null)
  const [dialog, setDialog] = useState<Dialog>(null)
  const [dialogBusy, setDialogBusy] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [dismissed, setDismissed] = useState('')
  const menuRef = useRef<HTMLDivElement>(null)

  const loadInventory = useCallback(async () => {
    setLoadError('')
    try { setItems(await service.getInventory()) }
    catch (e) { setItems(null); setLoadError(e instanceof Error ? e.message : 'Unable to load inventory.') }
  }, [])
  const loadAlerts = useCallback(() => {
    setAlertsError('')
    service.getAlerts('active').then(setAlerts).catch((e) => { setAlerts(null); setAlertsError(e instanceof Error ? e.message : 'Could not load alerts.') })
  }, [])
  const loadActivity = useCallback(() => {
    setActivityError('')
    service.getRecentActivity(4).then(setActivity).catch((e) => { setActivity(null); setActivityError(e instanceof Error ? e.message : 'Could not load activity.') })
    service.getNetChange(30).then(setNetChange).catch(() => setNetChange(null))
  }, [])
  const reloadAll = useCallback(async () => { await loadInventory(); loadAlerts(); loadActivity(); setReloadKey((k) => k + 1) }, [loadInventory, loadAlerts, loadActivity])
  useEffect(() => { void reloadAll() }, [reloadAll])

  useEffect(() => { if (notice?.kind !== 'ok') return; const id = window.setTimeout(() => setNotice(null), 5000); return () => window.clearTimeout(id) }, [notice])
  useEffect(() => {
    if (!menuOpen) return
    const close = (e: MouseEvent) => { if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenuOpen(false) }
    document.addEventListener('mousedown', close); document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc) }
  }, [menuOpen])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (items ?? []).filter((i) => {
      if (type && i.type !== type) return false
      if (category && i.category !== category) return false
      if (stock && statusOf(i.quantity, i.threshold) !== stock) return false
      return !q || [i.name, i.config, i.modelNumber, i.sku].join(' ').toLowerCase().includes(q)
    })
  }, [items, search, type, category, stock])

  const pageSize = tab === 'overview' ? 5 : 10
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const currentPage = Math.min(page, pages)
  const shown = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize)
  const resetPage = () => setPage(1)

  const lowCount = alerts?.filter((a) => a.condition === 'low_stock').length ?? 0
  const outCount = alerts?.filter((a) => a.condition === 'out_of_stock').length ?? 0
  const bannerKey = `${lowCount}-${outCount}`
  const showBanner = alerts !== null && alerts.length > 0 && dismissed !== bannerKey

  const byKey = useMemo(() => new Map((items ?? []).map((i) => [i.key, i])), [items])
  const openAdjust = (item: InventoryItem | null, adjustment: AdjustmentType = 'increase') => { setMenuOpen(false); setDialog({ type: 'adjust', item, adjustment }) }
  const onAction = (a: StockAction, item: InventoryItem) => (a.kind === 'adjust' ? openAdjust(item, a.type ?? 'increase') : setDialog({ type: 'threshold', item }))
  const adjustFromAlert = (a: StockAlert) => {
    const item = byKey.get(service.itemKey(a.type, a.itemId))
    if (item) openAdjust(item)
    else setNotice({ kind: 'error', text: 'That product is no longer in inventory.' })
  }
  const closeDialog = () => { if (!dialogBusy) setDialog(null) }

  const submitAdjustment = async (input: AdjustInput) => {
    const item = byKey.get(service.itemKey(input.type, input.id))
    const r = await service.adjustStock(input)           // throws on failure: the modal stays open
    setDialog(null)
    notifyStockChanged()
    await reloadAll()
    setNotice({ kind: 'ok', text: `${item ? label(item) : 'Stock'}: ${ADJUSTMENT_LABEL[input.adjustment].toLowerCase()} from ${r.previous} to ${r.next}.` })
  }
  const saveThreshold = async (item: InventoryItem, threshold: number) => {
    setDialogBusy(true)
    try {
      await service.setThreshold(item, threshold)
      setDialog(null); notifyStockChanged(); await reloadAll()
      setNotice({ kind: 'ok', text: `Low-stock threshold for ${label(item)} set to ${threshold}.` })
    } catch (e) { setNotice({ kind: 'error', text: e instanceof Error ? e.message : 'Could not save the threshold.' }); setDialog(null) }
    finally { setDialogBusy(false) }
  }

  const loading = items === null && !loadError
  const inventoryEmpty = items !== null && items.length === 0

  const inventoryCard = (
    <section className="adm-card adm-st-card" aria-labelledby="st-inv-title">
      <div className="adm-card-head">
        <div><h2 id="st-inv-title">{tab === 'overview' ? 'Inventory Overview' : 'All Inventory'}</h2><p>All products and pre-owned phones with current stock levels.</p></div>
        <div className="adm-st-adjust-wrap" ref={menuRef}>
          <button type="button" className="adm-add-product adm-st-adjust" aria-haspopup="menu" aria-expanded={menuOpen} onClick={() => setMenuOpen((v) => !v)}>
            <Plus size={18} aria-hidden="true" /> Adjust Stock <ChevronDown size={17} aria-hidden="true" />
          </button>
          {menuOpen && (
            <div className="adm-product-menu adm-st-adjust-menu" role="menu">
              {ADJUSTMENT_TYPES.map((t) => <button key={t.id} type="button" role="menuitem" onClick={() => openAdjust(null, t.id)}>{t.label}</button>)}
            </div>
          )}
        </div>
      </div>

      <div className="adm-st-tools">
        <label className="adm-product-search"><Search size={20} aria-hidden="true" />
          <input value={search} onChange={(e) => { setSearch(e.target.value); resetPage() }} placeholder="Search by product name, model, or SKU…" aria-label="Search inventory" /></label>
        <FilterSelect label="Type" value={type} shown={type === 'new' ? 'Brand New' : type === 'pre_owned' ? 'Pre-Owned' : 'All'} onChange={(v) => { setType(v); resetPage() }}>
          <option value="">All</option><option value="new">Brand New</option><option value="pre_owned">Pre-Owned</option>
        </FilterSelect>
        <FilterSelect label="Category" value={category} shown={category || 'All'} onChange={(v) => { setCategory(v); resetPage() }}>
          <option value="">All</option>{PRODUCT_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </FilterSelect>
        <FilterSelect label="Stock" value={stock} shown={{ '': 'All', in: 'In Stock', low: 'Low Stock', out: 'Out of Stock' }[stock]} onChange={(v) => { setStock(v as '' | StockStatus); resetPage() }}>
          <option value="">All</option><option value="in">In Stock</option><option value="low">Low Stock</option><option value="out">Out of Stock</option>
        </FilterSelect>
        <div className="adm-view-switch" role="group" aria-label="View">
          <button type="button" aria-label="List view" aria-pressed={view === 'list'} className={view === 'list' ? 'on' : ''} onClick={() => setView('list')}><List size={20} /></button>
          <button type="button" aria-label="Grid view" aria-pressed={view === 'grid'} className={view === 'grid' ? 'on' : ''} onClick={() => setView('grid')}><Grid2X2 size={19} /></button>
        </div>
      </div>

      {loading ? (
        <div className="adm-st-skeleton" role="status" aria-label="Loading inventory">{[0, 1, 2, 3, 4].map((n) => <div key={n}><span className="adm-skel sq" /><span className="adm-skel line" /><span className="adm-skel short" /></div>)}</div>
      ) : loadError ? (
        <div className="adm-product-empty" role="alert"><CircleAlert size={34} aria-hidden="true" /><strong>Inventory could not be loaded</strong><span>{loadError}</span>
          <button type="button" className="adm-add-product secondary" onClick={() => { setItems(null); void reloadAll() }}>Try again</button></div>
      ) : filtered.length === 0 ? (
        <div className="adm-product-empty"><PackageX size={34} aria-hidden="true" />
          <strong>{inventoryEmpty ? 'No inventory yet' : 'No products found'}</strong>
          <span>{inventoryEmpty ? 'Products and pre-owned phones you add will appear here with their stock levels.' : 'Try changing your search or filters.'}</span></div>
      ) : (
        <StockTable view={view} items={shown} total={filtered.length} page={currentPage} pageSize={pageSize} selected={selected} onSelect={setSelected} onPage={setPage} onAction={onAction} />
      )}
    </section>
  )

  const lowPanel = <LowStockPanel alerts={alerts} error={alertsError} onViewAll={() => setTab('alerts')} onRetry={loadAlerts} onAdjust={adjustFromAlert} />

  return (
    <div className="adm-products adm-st">
      {showBanner && (
        <div className={`adm-st-banner${lowCount === 0 ? ' out' : ''}`} role="alert">
          <AlertTriangle size={26} aria-hidden="true" />
          <p>
            {lowCount > 0 && <><b>Low Stock Alert:</b> <em>{lowCount}</em> {lowCount === 1 ? 'product is' : 'products are'} running low on stock.</>}
            {lowCount > 0 && outCount > 0 && ' '}
            {outCount > 0 && <><b>Out of Stock:</b> <em>{outCount}</em> {outCount === 1 ? 'product has' : 'products have'} no stock left.</>}
          </p>
          <button type="button" className="adm-st-banner-btn" onClick={() => setTab('alerts')}>View Alerts <ArrowRight size={16} aria-hidden="true" /></button>
          <button type="button" className="adm-st-banner-x" onClick={() => setDismissed(bannerKey)} aria-label="Dismiss alert"><X size={18} /></button>
        </div>
      )}

      <StockStats items={items} netChange={netChange} />

      <div className="adm-product-tabs">
        <div className="adm-product-tab-list" role="tablist" aria-label="Stock sections">
          {TABS.map(({ id, label: text, icon: Icon }) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? 'active' : ''} onClick={() => { setTab(id); resetPage() }}>
              <Icon size={18} aria-hidden="true" /> {text}
              {id === 'alerts' && alerts && alerts.length > 0 && <span className="adm-st-tab-badge">{alerts.length}</span>}
            </button>
          ))}
        </div>
      </div>

      {notice && (
        <div className={`adm-product-${notice.kind === 'ok' ? 'ok' : 'error'}`} role={notice.kind === 'ok' ? 'status' : 'alert'}>
          {notice.kind === 'ok' ? <CircleCheck size={18} aria-hidden="true" /> : <CircleAlert size={18} aria-hidden="true" />}{notice.text}
          <button type="button" onClick={() => setNotice(null)} aria-label="Dismiss"><X size={16} /></button>
        </div>
      )}

      {tab === 'overview' && (
        <div className="adm-st-grid">
          {inventoryCard}
          <aside className="adm-st-aside">{lowPanel}<RecentActivity records={activity} error={activityError} onViewHistory={() => setTab('history')} onRetry={loadActivity} /></aside>
        </div>
      )}
      {tab === 'inventory' && inventoryCard}
      {tab === 'alerts' && <StockAlertsView active={alerts} activeError={alertsError} items={items ?? []} reloadKey={reloadKey} onRetry={loadAlerts} onAdjust={(i) => openAdjust(i)} />}
      {tab === 'adjustment' && (
        <section className="adm-st-view">
          <div className="adm-card-head"><div><h2>Stock Adjustment</h2><p>Choose what happened, then pick the product. Every change is recorded in Stock History.</p></div></div>
          <div className="adm-st-launch">
            {ADJUSTMENT_TYPES.map((t) => <button key={t.id} type="button" className={`adm-st-type-card ${t.id}`} onClick={() => openAdjust(null, t.id)}><strong>{t.label}</strong><small>{t.hint}</small></button>)}
          </div>
          {loading ? <div className="adm-product-empty" role="status">Loading inventory…</div> : loadError ? null : (
            <>
              <label className="adm-product-search"><Search size={20} aria-hidden="true" /><input value={search} onChange={(e) => { setSearch(e.target.value); resetPage() }} placeholder="Find a product to adjust…" aria-label="Search inventory" /></label>
              {filtered.length === 0 ? <div className="adm-product-empty"><PackageX size={34} aria-hidden="true" /><strong>{inventoryEmpty ? 'No inventory yet' : 'No products found'}</strong></div>
                : <StockTable view="list" mode="adjust" items={shown} total={filtered.length} page={currentPage} pageSize={pageSize} selected={selected} onSelect={setSelected} onPage={setPage} onAction={onAction} />}
            </>
          )}
        </section>
      )}
      {tab === 'history' && <StockHistoryView reloadKey={reloadKey} />}

      {dialog?.type === 'adjust' && <AdjustStockModal items={items ?? []} item={dialog.item} initialType={dialog.adjustment} onClose={closeDialog} onSubmit={submitAdjustment} />}
      {dialog?.type === 'threshold' && <ThresholdDialog item={dialog.item} busy={dialogBusy} onSave={(n) => void saveThreshold(dialog.item, n)} onCancel={closeDialog} />}
    </div>
  )
}

export default function StockManagement() {
  return (
    <AdminLayout>
      <AdminGate><StockContent /></AdminGate>
    </AdminLayout>
  )
}
