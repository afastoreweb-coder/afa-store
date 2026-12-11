import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ChevronDown, CircleAlert, CircleCheck, Grid2X2, List, Package, Plus, Search, X } from 'lucide-react'
import AdminLayout from '../components/AdminLayout'
import AdminGate from '../components/AdminGate'
import CategoryCards from '../components/products/CategoryCards'
import ProductsTable from '../components/products/ProductsTable'
import type { RowAction } from '../components/products/ProductsTable'
import ProductFormModal from '../components/products/ProductFormModal'
import StockDialog from '../components/products/StockDialog'
import DetailsDialog from '../components/products/DetailsDialog'
import ConfirmDialog from '../components/products/ConfirmDialog'
import { PRODUCT_CATEGORIES, PRODUCT_STATUSES, CATEGORY_PLURAL, CATEGORY_SLUG, categoryFromSlug, stockOf, stockState } from '../types/products'
import type { ProductCategory, ProductStatus, StockFilter, StoreProduct } from '../types/products'
import { statusLabel } from '../components/products/categoryMeta'
import * as service from '../services/productsService'
import { deletionMessage } from '../services/contentDeletion'
import '../admin.css'

const PAGE_SIZE = 5

type FormState = { product?: StoreProduct; focusImages?: boolean } | null
type Notice = { kind: 'ok' | 'error'; text: string } | null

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

function ProductsContent() {
  const [params, setParams] = useSearchParams()
  const category = categoryFromSlug(params.get('category'))

  const [products, setProducts] = useState<StoreProduct[] | null>(null)
  const [loadError, setLoadError] = useState('')
  const [notice, setNotice] = useState<Notice>(null)
  const [status, setStatus] = useState<ProductStatus | 'all'>('all')
  const [stock, setStock] = useState<StockFilter>('all')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [view, setView] = useState<'list' | 'grid'>('list')
  const [selected, setSelected] = useState<string[]>([])
  const [busyId, setBusyId] = useState<string | null>(null)

  const [form, setForm] = useState<FormState>(null)
  const [stockFor, setStockFor] = useState<StoreProduct | null>(null)
  const [detailsFor, setDetailsFor] = useState<StoreProduct | null>(null)
  const [deleteFor, setDeleteFor] = useState<StoreProduct | null>(null)
  const [dialogBusy, setDialogBusy] = useState(false)

  const load = useCallback(async () => {
    setLoadError('')
    try { setProducts(await service.getProducts()) }
    catch (e) { setLoadError(e instanceof Error ? e.message : 'Unable to load products.') }
  }, [])
  useEffect(() => { void load() }, [load])

  useEffect(() => {
    if (notice?.kind !== 'ok') return
    const id = window.setTimeout(() => setNotice(null), 4500)
    return () => window.clearTimeout(id)
  }, [notice])

  const setCategory = (c: ProductCategory | null) => {
    setParams(c ? { category: CATEGORY_SLUG[c] } : {}, { replace: true })
    setPage(1)
  }

  const counts = useMemo(() => {
    if (!products) return null
    const byCategory = Object.fromEntries(PRODUCT_CATEGORIES.map((c) => [c, 0])) as Record<ProductCategory, number>
    const byStatus: Record<ProductStatus, number> = { published: 0, draft: 0, archived: 0 }
    for (const p of products) { byCategory[p.category]++; byStatus[p.status]++ }
    return { all: products.length, byCategory, byStatus }
  }, [products])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (products ?? []).filter((p) => {
      if (category && p.category !== category) return false
      if (status !== 'all' && p.status !== status) return false
      if (stock !== 'all' && stockState(stockOf(p)) !== { in_stock: 'in', low_stock: 'low', out_of_stock: 'out' }[stock]) return false
      if (!q) return true
      return [p.name, p.brand_name, p.model_number ?? '', ...p.variants.flatMap((v) => [v.sku, v.label, v.colour])].join(' ').toLowerCase().includes(q)
    })
  }, [products, category, status, stock, search])

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const currentPage = Math.min(page, pages)
  const shown = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)

  /** Runs one write, then refreshes the list. */
  const perform = async (id: string | null, work: () => Promise<void>, okText: string) => {
    setBusyId(id); setNotice(null)
    try { await work(); await load(); setNotice({ kind: 'ok', text: okText }) }
    catch (e) { setNotice({ kind: 'error', text: e instanceof Error ? e.message : 'Something went wrong.' }) }
    finally { setBusyId(null) }
  }

  const onAction = (action: RowAction, p: StoreProduct) => {
    switch (action) {
      case 'view': setDetailsFor(p); break
      case 'edit': setForm({ product: p }); break
      case 'images': setForm({ product: p, focusImages: true }); break
      case 'stock': setStockFor(p); break
      case 'delete': setDeleteFor(p); break
      case 'toggle-visibility': void perform(p.id, () => service.setVisibility(p, !p.is_visible), `${p.name} is now ${p.is_visible ? 'hidden from' : 'visible on'} the website.`); break
      case 'publish': void perform(p.id, () => service.setStatus(p, 'published'), `${p.name} was published.`); break
      case 'unpublish': void perform(p.id, () => service.setStatus(p, 'draft'), `${p.name} was unpublished and moved to Draft.`); break
      case 'archive': void perform(p.id, () => service.setStatus(p, 'archived'), `${p.name} was archived.`); break
    }
  }

  const confirmDelete = async () => {
    if (!deleteFor || dialogBusy) return // a second click while the first deletion runs does nothing
    const target = deleteFor
    setDialogBusy(true); setBusyId(target.id); setNotice(null)
    try {
      const result = await service.deleteProduct(target.id)
      // The database record is gone: update the screen immediately, then reload the real data.
      setProducts((list) => (list ? list.filter((p) => p.id !== target.id) : list))
      setSelected((s) => s.filter((id) => id !== target.id))
      setDeleteFor(null)
      const message = deletionMessage(`“${target.name}”`, result)
      setNotice({ kind: message.ok ? 'ok' : 'error', text: message.text })
      await load()
    } catch (e) {
      // Nothing was deleted (the database transaction is all-or-nothing), so the item stays in the list.
      setDeleteFor(null)
      setNotice({ kind: 'error', text: `“${target.name}” was not deleted. ${e instanceof Error ? e.message : 'Something went wrong.'}` })
    } finally { setDialogBusy(false); setBusyId(null) }
  }
  const saveStock = async (values: Record<string, number>) => {
    if (!stockFor) return
    setDialogBusy(true)
    await perform(stockFor.id, () => service.updateStock(values), `Stock updated for ${stockFor.name}.`)
    setDialogBusy(false); setStockFor(null)
  }

  const resetPage = () => setPage(1)
  const loading = products === null && !loadError
  const catalogueEmpty = products !== null && products.length === 0

  return (
    <div className="adm-products">
      <CategoryCards selected={category} counts={counts} onSelect={setCategory} />

      <div className="adm-product-tabs">
        <div className="adm-product-tab-list" role="tablist" aria-label="Publication status">
          <button type="button" role="tab" aria-selected={status === 'all'} className={status === 'all' ? 'active' : ''} onClick={() => { setStatus('all'); resetPage() }}>All Products{counts ? ` (${counts.all})` : ''}</button>
          {PRODUCT_STATUSES.map((s) => (
            <button key={s} type="button" role="tab" aria-selected={status === s} className={status === s ? 'active' : ''} onClick={() => { setStatus(s); resetPage() }}>{statusLabel(s)}{counts ? ` (${counts.byStatus[s]})` : ''}</button>
          ))}
        </div>
        <button type="button" className="adm-add-product" onClick={() => setForm({})}><Plus size={19} aria-hidden="true" /> Add New Product</button>
      </div>

      <div className="adm-product-tools">
        <label className="adm-product-search">
          <Search size={20} aria-hidden="true" />
          <input value={search} onChange={(e) => { setSearch(e.target.value); resetPage() }} placeholder="Search products (name, model, SKU...)" aria-label="Search products" />
        </label>
        <FilterSelect label="Category" value={category ? CATEGORY_SLUG[category] : ''} shown={category ? CATEGORY_PLURAL[category] : 'All'} onChange={(v) => setCategory(categoryFromSlug(v))}>
          <option value="">All</option>
          {PRODUCT_CATEGORIES.map((c) => <option key={c} value={CATEGORY_SLUG[c]}>{CATEGORY_PLURAL[c]}</option>)}
        </FilterSelect>
        <FilterSelect label="Status" value={status} shown={status === 'all' ? 'All' : statusLabel(status)} onChange={(v) => { setStatus(v as ProductStatus | 'all'); resetPage() }}>
          <option value="all">All</option>
          {PRODUCT_STATUSES.map((s) => <option key={s} value={s}>{statusLabel(s)}</option>)}
        </FilterSelect>
        <FilterSelect label="Stock" value={stock} shown={{ all: 'All', in_stock: 'In Stock', low_stock: 'Low Stock', out_of_stock: 'Out of Stock' }[stock]} onChange={(v) => { setStock(v as StockFilter); resetPage() }}>
          <option value="all">All</option><option value="in_stock">In Stock</option><option value="low_stock">Low Stock</option><option value="out_of_stock">Out of Stock</option>
        </FilterSelect>
        <div className="adm-view-switch" role="group" aria-label="View">
          <button type="button" aria-label="List view" aria-pressed={view === 'list'} className={view === 'list' ? 'on' : ''} onClick={() => setView('list')}><List size={20} /></button>
          <button type="button" aria-label="Grid view" aria-pressed={view === 'grid'} className={view === 'grid' ? 'on' : ''} onClick={() => setView('grid')}><Grid2X2 size={19} /></button>
        </div>
      </div>

      {notice && (
        <div className={`adm-product-${notice.kind === 'ok' ? 'ok' : 'error'}`} role={notice.kind === 'ok' ? 'status' : 'alert'}>
          {notice.kind === 'ok' ? <CircleCheck size={18} aria-hidden="true" /> : <CircleAlert size={18} aria-hidden="true" />}{notice.text}
          <button type="button" onClick={() => setNotice(null)} aria-label="Dismiss"><X size={16} /></button>
        </div>
      )}

      {loading ? (
        <div className="adm-product-empty" role="status">Loading products…</div>
      ) : loadError ? (
        <div className="adm-product-empty" role="alert">
          <CircleAlert size={34} aria-hidden="true" /><strong>Products could not be loaded</strong><span>{loadError}</span>
          <button type="button" className="adm-add-product secondary" onClick={() => { setProducts(null); void load() }}>Try again</button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="adm-product-empty">
          <Package size={34} aria-hidden="true" />
          <strong>{catalogueEmpty ? 'No products yet' : 'No products found'}</strong>
          <span>{catalogueEmpty ? 'Your product catalogue is empty. Add your first product to get started.' : 'Try changing your search or filters.'}</span>
          {catalogueEmpty && <button type="button" className="adm-add-product" onClick={() => setForm({})}><Plus size={18} aria-hidden="true" /> Add New Product</button>}
        </div>
      ) : (
        <ProductsTable view={view} products={shown} total={filtered.length} page={currentPage} pageSize={PAGE_SIZE} selected={selected}
          busyId={busyId} onSelect={setSelected} onPage={setPage} onAction={onAction} />
      )}

      {form && (
        <ProductFormModal product={form.product} focusImages={form.focusImages} defaultCategory={category ?? undefined}
          onClose={() => setForm(null)}
          onSaved={(text) => { setForm(null); setNotice({ kind: 'ok', text }); void load() }} />
      )}
      {stockFor && <StockDialog product={stockFor} busy={dialogBusy} onSave={(v) => void saveStock(v)} onCancel={() => setStockFor(null)} onEditVariants={() => { setForm({ product: stockFor }); setStockFor(null) }} />}
      {detailsFor && <DetailsDialog product={detailsFor} onClose={() => setDetailsFor(null)} onEdit={() => { setForm({ product: detailsFor }); setDetailsFor(null) }} />}
      {deleteFor && (
        <ConfirmDialog title="Delete product" confirmLabel="Delete product" danger busy={dialogBusy} onConfirm={() => void confirmDelete()} onCancel={() => setDeleteFor(null)}>
          <p>Permanently delete the product <b>{deleteFor.name}</b>? This cannot be undone.</p>
          <p>This removes the product record, its {deleteFor.variants.length} variant{deleteFor.variants.length === 1 ? '' : 's'} (storage and colours), specifications, highlights and descriptions from the database.
            {deleteFor.images.length > 0
              ? ` Its ${deleteFor.images.length} uploaded image${deleteFor.images.length === 1 ? '' : 's'} will also be deleted from Supabase Storage, except any file that another product still uses.`
              : ' It has no uploaded images.'}</p>
          <p className="adm-form-hint">To keep the record but remove it from the website, use Hide or Archive instead.</p>
        </ConfirmDialog>
      )}
    </div>
  )
}

export default function ProductsManagement() {
  return (
    <AdminLayout>
      <AdminGate><ProductsContent /></AdminGate>
    </AdminLayout>
  )
}
