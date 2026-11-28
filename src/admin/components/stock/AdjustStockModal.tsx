import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowDownCircle, ArrowUpCircle, CircleAlert, Minus, PencilLine, Plus, Search, X } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { ADJUSTMENT_REASONS, ADJUSTMENT_TYPES, NOTES_LIMIT, previewAdjustment, statusOf } from '../../types/stock'
import type { AdjustInput, AdjustmentReason, AdjustmentType, InventoryItem } from '../../types/stock'
import { StatusPill, Thumb, TypePill, signed } from './StockBits'

interface Props {
  /** Every inventory item, used by the product picker when none is preselected. */
  items: InventoryItem[]
  item: InventoryItem | null
  initialType?: AdjustmentType
  onClose: () => void
  /** Must throw on failure; the modal stays open and shows the message. */
  onSubmit: (input: AdjustInput) => Promise<void>
}

const TYPE_ICON: Record<AdjustmentType, LucideIcon> = { increase: ArrowUpCircle, decrease: ArrowDownCircle, set: PencilLine }
const QTY_LABEL: Record<AdjustmentType, string> = { increase: 'Quantity to add', decrease: 'Quantity to remove', set: 'New quantity' }

export default function AdjustStockModal({ items, item: initial, initialType = 'increase', onClose, onSubmit }: Props) {
  const [picked, setPicked] = useState<InventoryItem | null>(initial)
  const [search, setSearch] = useState('')
  const [adjustment, setAdjustment] = useState<AdjustmentType>(initialType)
  const [qty, setQty] = useState('')
  const [reason, setReason] = useState<AdjustmentReason | ''>('')
  const [reference, setReference] = useState('')
  const [notes, setNotes] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [touched, setTouched] = useState(false)
  const submitting = useRef(false)

  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && !submitting.current) onClose() }
    document.addEventListener('keydown', esc)
    return () => document.removeEventListener('keydown', esc)
  }, [onClose])

  const matches = useMemo(() => {
    const q = search.trim().toLowerCase()
    return items.filter((i) => !q || [i.name, i.config, i.sku, i.modelNumber].join(' ').toLowerCase().includes(q)).slice(0, 6)
  }, [items, search])

  const quantity = qty.trim() === '' ? null : Number(qty)
  const preview = picked ? previewAdjustment(picked.quantity, adjustment, quantity) : { next: null, change: null, error: '' }
  const fieldErrors = {
    product: picked ? '' : 'Select a product.',
    qty: quantity === null ? 'Enter a quantity.' : !Number.isInteger(quantity) || quantity < 0 ? 'Use a whole number, zero or more.' : preview.error,
    reason: reason ? '' : 'Choose a reason.',
  }
  const valid = !fieldErrors.product && !fieldErrors.qty && !fieldErrors.reason

  const step = (d: number) => setQty(String(Math.max(0, (Number.isFinite(Number(qty)) && qty !== '' ? Math.floor(Number(qty)) : 0) + d)))

  const submit = async () => {
    setTouched(true)
    if (submitting.current || !valid || !picked || !reason || quantity === null) return
    submitting.current = true; setBusy(true); setError('')
    try { await onSubmit({ type: picked.type, id: picked.id, adjustment, quantity, reason, reference, notes }) }
    catch (e) { setError(e instanceof Error ? e.message : 'The stock could not be updated.'); submitting.current = false; setBusy(false) }
  }

  const nextStatus = picked && preview.next !== null ? statusOf(preview.next, picked.threshold) : null

  return (
    <div className="adm-modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) onClose() }}>
      <section className="adm-dialog wide adm-st-modal" role="dialog" aria-modal="true" aria-label="Adjust stock">
        <div className="adm-modal-head">
          <div><h2>Adjust Stock</h2><p>Update the quantity for one product. Nothing is saved until you confirm.</p></div>
          <button type="button" onClick={onClose} disabled={busy} aria-label="Close"><X size={22} /></button>
        </div>

        <div className="adm-product-form adm-st-modal-body">
          {picked ? (
            <div className="adm-st-picked">
              <Thumb src={picked.image} category={picked.category} size="lg" />
              <div className="adm-st-picked-info">
                <strong>{picked.name}</strong>
                <span>{picked.config || '—'}</span>
                <div className="adm-st-picked-meta"><TypePill type={picked.type} /><span>{picked.category}</span></div>
              </div>
              <div className="adm-st-picked-stock"><small>Current stock</small><b className={`adm-st-qty ${statusOf(picked.quantity, picked.threshold)}`}>{picked.quantity}</b></div>
              {!initial && <button type="button" className="adm-st-change" onClick={() => setPicked(null)} disabled={busy}>Change</button>}
            </div>
          ) : (
            <div className="adm-st-picker">
              <label className="adm-product-search"><Search size={18} aria-hidden="true" /><input autoFocus value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search product, model or SKU…" aria-label="Search products" /></label>
              {items.length === 0 ? <p className="adm-form-hint">There are no products in inventory yet.</p> : matches.length === 0 ? <p className="adm-form-hint">No products match “{search}”.</p> : (
                <ul className="adm-st-picker-list">
                  {matches.map((i) => (
                    <li key={i.key}><button type="button" onClick={() => setPicked(i)}>
                      <Thumb src={i.image} category={i.category} size="sm" />
                      <span><b>{i.name}</b><small>{i.config || '—'}</small></span>
                      <TypePill type={i.type} /><em>{i.quantity} in stock</em>
                    </button></li>
                  ))}
                </ul>
              )}
              {touched && fieldErrors.product && <span className="adm-field-error">{fieldErrors.product}</span>}
            </div>
          )}

          <h3>Adjustment type</h3>
          <div className="adm-st-types" role="radiogroup" aria-label="Adjustment type">
            {ADJUSTMENT_TYPES.map((t) => {
              const Icon = TYPE_ICON[t.id]
              return (
                <button key={t.id} type="button" role="radio" aria-checked={adjustment === t.id} className={`adm-st-type-card ${t.id}${adjustment === t.id ? ' on' : ''}`} onClick={() => setAdjustment(t.id)} disabled={busy}>
                  <Icon size={24} aria-hidden="true" /><strong>{t.label}</strong><small>{t.hint}</small>
                </button>
              )
            })}
          </div>

          <div className="adm-form-grid">
            <label>{QTY_LABEL[adjustment]}
              <span className="adm-st-stepper">
                <button type="button" onClick={() => step(-1)} aria-label="Decrease quantity" disabled={busy}><Minus size={16} /></button>
                <input type="number" inputMode="numeric" min={0} step={1} value={qty} onChange={(e) => setQty(e.target.value)} placeholder="0" disabled={busy} aria-invalid={touched && !!fieldErrors.qty} />
                <button type="button" onClick={() => step(1)} aria-label="Increase quantity" disabled={busy}><Plus size={16} /></button>
              </span>
              {(touched || qty !== '') && fieldErrors.qty && <span className="adm-field-error">{fieldErrors.qty}</span>}
            </label>
            <label>Reason <span className="adm-st-req">*</span>
              <select value={reason} onChange={(e) => setReason(e.target.value as AdjustmentReason | '')} disabled={busy} aria-invalid={touched && !!fieldErrors.reason}>
                <option value="">Select a reason</option>
                {ADJUSTMENT_REASONS.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
              </select>
              {touched && fieldErrors.reason && <span className="adm-field-error">{fieldErrors.reason}</span>}
            </label>
          </div>

          <div className="adm-st-preview" aria-live="polite">
            <div><small>Previous stock</small><b>{picked ? picked.quantity : '—'}</b></div>
            <div><small>Quantity change</small><b className={preview.change === null ? '' : preview.change > 0 ? 'up' : preview.change < 0 ? 'down' : ''}>{preview.change === null ? '—' : signed(preview.change)}</b></div>
            <div className="next"><small>New stock</small><b>{preview.next === null ? '—' : preview.next}</b>{nextStatus && <StatusPill status={nextStatus} />}</div>
          </div>

          <div className="adm-form-grid">
            <label>Reference number <span className="adm-st-opt">(optional)</span>
              <input value={reference} maxLength={60} onChange={(e) => setReference(e.target.value)} placeholder="Invoice, GRN or order number" disabled={busy} />
            </label>
            <label>Notes <span className="adm-st-opt">(optional)</span>
              <textarea rows={2} value={notes} maxLength={NOTES_LIMIT} onChange={(e) => setNotes(e.target.value)} placeholder="Add a short note" disabled={busy} />
              <span className="adm-st-count">{notes.length}/{NOTES_LIMIT}</span>
            </label>
          </div>

          {error && <div className="adm-product-error" role="alert"><CircleAlert size={18} aria-hidden="true" />{error}</div>}
        </div>

        <div className="adm-modal-actions">
          <button type="button" className="adm-modal-cancel" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="button" className="adm-add-product" onClick={() => void submit()} disabled={busy || (touched && !valid)}>{busy ? 'Updating…' : 'Update Stock'}</button>
        </div>
      </section>
    </div>
  )
}
