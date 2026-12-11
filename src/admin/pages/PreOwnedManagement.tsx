import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { ChevronDown, CircleAlert, CircleCheck, Grid2X2, List, Plus, Search, Smartphone, X } from 'lucide-react'
import AdminLayout from '../components/AdminLayout'
import AdminGate from '../components/AdminGate'
import PreOwnedStats from '../components/preowned/PreOwnedStats'
import type { PhoneStats } from '../components/preowned/PreOwnedStats'
import PreOwnedTable from '../components/preowned/PreOwnedTable'
import type { PhoneAction } from '../components/preowned/PreOwnedTable'
import AddPhoneModal from '../components/preowned/AddPhoneModal'
import { EditPhoneDialog, PhoneDetailsDialog, PhoneImagesDialog } from '../components/preowned/PhoneDialogs'
import type { EditMode } from '../components/preowned/PhoneDialogs'
import ConfirmDialog from '../components/products/ConfirmDialog'
import { deletionMessage } from '../services/contentDeletion'
import * as service from '../services/preOwnedService'
import type { ImageDraft, VideoChange } from '../services/preOwnedService'
import { BATTERY_RANGES, inTab } from '../types/preOwned'
import type { AdminPhone, NewPhoneInput, PhonePatch, PhoneStockFilter, PhoneTab } from '../types/preOwned'
import '../admin.css'

const PAGE_SIZE = 10
const TABS: { id: PhoneTab; label: string }[] = [
  { id: 'all', label: 'All Phones' }, { id: 'in_stock', label: 'In Stock' }, { id: 'sold', label: 'Sold' }, { id: 'archived', label: 'Archived' },
]

type Notice = { kind: 'ok' | 'error'; text: string } | null
type Dialog =
  | { type: 'details'; phone: AdminPhone }
  | { type: 'edit'; phone: AdminPhone; mode: EditMode }
  | { type: 'images'; phone: AdminPhone }
  | { type: 'delete'; phone: AdminPhone }
  | { type: 'add' }
  | { type: 'editFull'; phone: AdminPhone }
  | null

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

function PreOwnedContent() {
  const [phones, setPhones] = useState<AdminPhone[] | null>(null)
  const [loadError, setLoadError] = useState('')
  const [notice, setNotice] = useState<Notice>(null)
  const [tab, setTab] = useState<PhoneTab>('all')
  const [search, setSearch] = useState('')
  const [model, setModel] = useState('')
  const [condition, setCondition] = useState('')
  const [battery, setBattery] = useState('')
  const [stock, setStock] = useState<PhoneStockFilter>('all')
  const [page, setPage] = useState(1)
  const [view, setView] = useState<'list' | 'grid'>('list')
  const [selected, setSelected] = useState<string[]>([])
  const [busyId, setBusyId] = useState<string | null>(null)
  const [dialog, setDialog] = useState<Dialog>(null)
  const [dialogBusy, setDialogBusy] = useState(false)

  const load = useCallback(async () => {
    setLoadError('')
    try { setPhones(await service.getPhones()) }
    catch (e) { setLoadError(e instanceof Error ? e.message : 'Unable to load pre-owned phones.') }
  }, [])
  useEffect(() => { void load() }, [load])
  useEffect(() => {
    if (notice?.kind !== 'ok') return
    const id = window.setTimeout(() => setNotice(null), 4500)
    return () => window.clearTimeout(id)
  }, [notice])

  const stats = useMemo<PhoneStats | null>(() => {
    if (!phones) return null
    const stocked = phones.filter((p) => inTab(p, 'in_stock'))
    const batt = stocked.map((p) => p.battery_health).filter((n): n is number => n !== null)
    const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null)
    return { total: phones.length, inStock: stocked.length, sold: phones.filter((p) => inTab(p, 'sold')).length, avgBattery: avg(batt), avgPrice: avg(stocked.map((p) => p.price_lkr)) }
  }, [phones])

  const tabCount = (id: PhoneTab) => (phones ? ` (${phones.filter((p) => inTab(p, id)).length})` : '')
  const models = useMemo(() => [...new Set((phones ?? []).map((p) => p.name).filter(Boolean))].sort(), [phones])
  const conditions = useMemo(() => [...new Set((phones ?? []).map((p) => p.physical_condition).filter(Boolean))].sort(), [phones])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    const range = BATTERY_RANGES.find((r) => r.id === battery)
    return (phones ?? []).filter((p) => {
      if (!inTab(p, tab)) return false
      if (model && p.name !== model) return false
      if (condition && p.physical_condition !== condition) return false
      if (battery === 'none' ? p.battery_health !== null : range && (p.battery_health === null || !range.test(p.battery_health))) return false
      if (stock === 'available' && !((p.stock_quantity ?? 0) > 0)) return false
      if (stock === 'none' && (p.stock_quantity ?? 0) > 0) return false
      return !q || [p.name, p.storage, p.color, p.imei ?? ''].join(' ').toLowerCase().includes(q)
    })
  }, [phones, tab, model, condition, battery, stock, search])

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const currentPage = Math.min(page, pages)
  const shown = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)
  const resetPage = () => setPage(1)

  const perform = async (id: string | null, work: () => Promise<void>, okText: string): Promise<boolean> => {
    setBusyId(id); setNotice(null)
    try { await work(); await load(); setNotice({ kind: 'ok', text: okText }); return true }
    catch (e) { setNotice({ kind: 'error', text: e instanceof Error ? e.message : 'Something went wrong.' }); return false }
    finally { setBusyId(null) }
  }
  const label = (p: AdminPhone) => [p.name, p.storage].filter(Boolean).join(' ')

  const onAction = (action: PhoneAction, p: AdminPhone) => {
    switch (action) {
      case 'view': setDialog({ type: 'details', phone: p }); break
      case 'edit': setDialog({ type: 'editFull', phone: p }); break
      case 'battery': case 'condition': case 'price': case 'stock': setDialog({ type: 'edit', phone: p, mode: action }); break
      case 'images': setDialog({ type: 'images', phone: p }); break
      case 'delete': setDialog({ type: 'delete', phone: p }); break
      case 'publish': void perform(p.id, () => service.setStatus(p.id, 'published'), `${label(p)} was published.`); break
      case 'unpublish': void perform(p.id, () => service.setStatus(p.id, 'draft'), `${label(p)} was unpublished and moved to Draft.`); break
      case 'archive': void perform(p.id, () => service.setStatus(p.id, 'archived'), `${label(p)} was archived.`); break
      case 'restore': void perform(p.id, () => service.setStatus(p.id, 'draft'), `${label(p)} was restored as a draft.`); break
      case 'sold': void perform(p.id, () => service.markSold(p.id), `${label(p)} was marked as sold. The record is kept.`); break
      case 'in-stock': void perform(p.id, () => service.markInStock(p), `${label(p)} is back in stock.`); break
    }
  }

  const closeDialog = () => { if (!dialogBusy) setDialog(null) }
  const runDialog = async (phone: AdminPhone, work: () => Promise<void>, okText: string) => {
    setDialogBusy(true)
    const ok = await perform(phone.id, work, okText)
    setDialogBusy(false)
    if (ok) setDialog(null)
  }
  const saveEdit = (phone: AdminPhone, patch: PhonePatch) => void runDialog(phone, () => service.updatePhone(phone.id, patch), `${label(phone)} was updated.`)
  const saveMedia = (phone: AdminPhone, images: ImageDraft[], video: VideoChange) => void runDialog(phone, async () => {
    // Video first: if it fails nothing else has been changed. Images are only written when they actually changed.
    await service.saveVideo(phone, video)
    const unchanged = images.length === phone.images.length && images.every((d, n) => !d.file && d.src === phone.images[n].src && d.label === phone.images[n].label)
    if (!unchanged) await service.saveImages(phone, images)
  }, `Images and video updated for ${label(phone)}.`)
  const confirmDelete = async (phone: AdminPhone) => {
    if (dialogBusy) return // a second click while the first deletion runs does nothing
    setDialogBusy(true); setBusyId(phone.id); setNotice(null)
    try {
      const result = await service.deletePhone(phone.id)
      // The database record is gone: update the screen immediately, then reload the real data.
      setPhones((list) => (list ? list.filter((p) => p.id !== phone.id) : list))
      setSelected((s) => s.filter((id) => id !== phone.id))
      setDialog(null)
      const message = deletionMessage(`“${label(phone)}”`, result)
      setNotice({ kind: message.ok ? 'ok' : 'error', text: message.text })
      await load()
    } catch (e) {
      // Nothing was deleted (the database transaction is all-or-nothing), so the phone stays in the list.
      setDialog(null)
      setNotice({ kind: 'error', text: `“${label(phone)}” was not deleted. ${e instanceof Error ? e.message : 'Something went wrong.'}` })
    } finally { setDialogBusy(false); setBusyId(null) }
  }
  /** Called by the Edit modal. Saves onto the existing record; throws on failure so the modal stays open with the message. */
  const updatePhoneFull = async (phone: AdminPhone, input: NewPhoneInput, video: VideoChange) => {
    await service.updatePhoneFull(phone, input, video)
    await load()
    setDialog(null)
    setNotice({ kind: 'ok', text: `${label(phone)} was updated.` })
  }
  const onAdd = () => { setNotice(null); setDialog({ type: 'add' }) }
  /** Called by the Add Phone modal. Throws on failure so the modal can show the error and stay open. */
  const createPhone = async (input: NewPhoneInput) => {
    await service.createPhone(input)
    await load()
    // Make sure the new phone is visible: clear filters and move to a tab that contains it.
    setSearch(''); setModel(''); setCondition(''); setBattery(''); setStock('all'); resetPage(); setSelected([])
    const target: PhoneTab = input.availability === 'sold' ? 'sold' : 'in_stock'
    if (tab !== 'all' && tab !== target) setTab(target)
    setDialog(null)
    setNotice({ kind: 'ok', text: `${[input.name.trim(), input.storage.trim()].join(' ')} was added${input.status === 'published' ? ' and published' : ' as a draft'}.` })
  }

  const loading = phones === null && !loadError
  const catalogueEmpty = phones !== null && phones.length === 0

  return (
    <div className="adm-products">
      <PreOwnedStats stats={stats} />

      <div className="adm-product-tabs">
        <div className="adm-product-tab-list" role="tablist" aria-label="Phone status">
          {TABS.map((t) => (
            <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'active' : ''} onClick={() => { setTab(t.id); resetPage() }}>{t.label}{tabCount(t.id)}</button>
          ))}
        </div>
        <button type="button" className="adm-add-product" onClick={onAdd}><Plus size={19} aria-hidden="true" /> Add Pre-Owned Phone</button>
      </div>

      <div className="adm-product-tools adm-po-tools">
        <label className="adm-product-search">
          <Search size={20} aria-hidden="true" />
          <input value={search} onChange={(e) => { setSearch(e.target.value); resetPage() }} placeholder="Search by model, storage, or IMEI..." aria-label="Search phones" />
        </label>
        <FilterSelect label="Model" value={model} shown={model || 'All'} onChange={(v) => { setModel(v); resetPage() }}>
          <option value="">All</option>{models.map((m) => <option key={m} value={m}>{m}</option>)}
        </FilterSelect>
        <FilterSelect label="Condition" value={condition} shown={condition || 'All'} onChange={(v) => { setCondition(v); resetPage() }}>
          <option value="">All</option>{conditions.map((c) => <option key={c} value={c}>{c}</option>)}
        </FilterSelect>
        <FilterSelect label="Battery" value={battery} shown={battery === 'none' ? 'Not recorded' : BATTERY_RANGES.find((r) => r.id === battery)?.label ?? 'All'} onChange={(v) => { setBattery(v); resetPage() }}>
          <option value="">All</option>{BATTERY_RANGES.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}<option value="none">Not recorded</option>
        </FilterSelect>
        <FilterSelect label="Stock" value={stock} shown={{ all: 'All', available: 'Available', none: 'None' }[stock]} onChange={(v) => { setStock(v as PhoneStockFilter); resetPage() }}>
          <option value="all">All</option><option value="available">Available</option><option value="none">None</option>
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
        <div className="adm-product-empty" role="status">Loading pre-owned phones…</div>
      ) : loadError ? (
        <div className="adm-product-empty" role="alert">
          <CircleAlert size={34} aria-hidden="true" /><strong>Pre-owned phones could not be loaded</strong><span>{loadError}</span>
          <button type="button" className="adm-add-product secondary" onClick={() => { setPhones(null); void load() }}>Try again</button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="adm-product-empty">
          <Smartphone size={34} aria-hidden="true" />
          <strong>{catalogueEmpty ? 'No pre-owned phones yet' : 'No phones found'}</strong>
          <span>{catalogueEmpty ? 'Your pre-owned inventory is empty. Add your first pre-owned phone to get started.' : 'Try changing your search or filters.'}</span>
          {catalogueEmpty && <button type="button" className="adm-add-product" onClick={onAdd}><Plus size={18} aria-hidden="true" /> Add Pre-Owned Phone</button>}
        </div>
      ) : (
        <PreOwnedTable view={view} phones={shown} total={filtered.length} page={currentPage} pageSize={PAGE_SIZE} selected={selected}
          busyId={busyId} onSelect={setSelected} onPage={setPage} onAction={onAction} />
      )}

      {dialog?.type === 'add' && <AddPhoneModal modelSuggestions={models} onCreate={createPhone} onClose={() => setDialog(null)} />}
      {dialog?.type === 'editFull' && <AddPhoneModal key={dialog.phone.id} phone={dialog.phone} modelSuggestions={models} onUpdate={updatePhoneFull} onClose={() => setDialog(null)} />}
      {dialog?.type === 'details' && <PhoneDetailsDialog phone={dialog.phone} onClose={closeDialog} onEdit={() => setDialog({ type: 'editFull', phone: dialog.phone })} />}
      {dialog?.type === 'edit' && <EditPhoneDialog key={dialog.mode} phone={dialog.phone} mode={dialog.mode} busy={dialogBusy} onSave={(patch) => saveEdit(dialog.phone, patch)} onCancel={closeDialog} />}
      {dialog?.type === 'images' && <PhoneImagesDialog phone={dialog.phone} busy={dialogBusy} onSave={(imgs, video) => saveMedia(dialog.phone, imgs, video)} onCancel={closeDialog} />}
      {dialog?.type === 'delete' && (
        <ConfirmDialog title="Delete phone" confirmLabel="Delete phone" danger busy={dialogBusy} onConfirm={() => void confirmDelete(dialog.phone)} onCancel={closeDialog}>
          <p>Permanently delete the Pre-Owned phone <b>{label(dialog.phone)}</b>? This cannot be undone.</p>
          <p>This removes the phone record and its private details from the database.
            {dialog.phone.images.length + (dialog.phone.video_path ? 1 : 0) > 0
              ? ` Its ${dialog.phone.images.length} image${dialog.phone.images.length === 1 ? '' : 's'}${dialog.phone.video_path ? ' and its video' : ''} will also be deleted from Supabase Storage, except any file another record still uses.`
              : ' It has no uploaded images or video.'}</p>
          <p className="adm-form-hint">If the phone was sold, use Mark as sold instead. That keeps its record.</p>
        </ConfirmDialog>
      )}
    </div>
  )
}

export default function PreOwnedManagement() {
  return (
    <AdminLayout>
      <AdminGate><PreOwnedContent /></AdminGate>
    </AdminLayout>
  )
}
