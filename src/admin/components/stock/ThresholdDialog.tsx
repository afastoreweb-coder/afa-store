import { useState } from 'react'
import { Dialog } from '../products/ConfirmDialog'
import type { InventoryItem } from '../../types/stock'

interface Props { item: InventoryItem; busy: boolean; onSave: (threshold: number) => void; onCancel: () => void }

/** Edits the low-stock threshold. Status and alerts are recalculated from it by the database. */
export default function ThresholdDialog({ item, busy, onSave, onCancel }: Props) {
  const [value, setValue] = useState(String(item.threshold))
  const n = value.trim() === '' ? NaN : Number(value)
  const valid = Number.isInteger(n) && n >= 0
  return (
    <Dialog title="Low-stock threshold" onClose={() => { if (!busy) onCancel() }} footer={
      <>
        <button type="button" className="adm-modal-cancel" onClick={onCancel} disabled={busy}>Cancel</button>
        <button type="button" className="adm-add-product" onClick={() => valid && onSave(n)} disabled={busy || !valid}>{busy ? 'Saving…' : 'Save threshold'}</button>
      </>
    }>
      <p><b>{item.name}</b>{item.config ? ` · ${item.config}` : ''}</p>
      <p className="adm-form-hint">The product is “Low Stock” when its quantity is above zero and at or below this number.</p>
      <div className="adm-dialog-form single">
        <label>Alert when stock is at or below
          <input type="number" min={0} step={1} value={value} onChange={(e) => setValue(e.target.value)} autoFocus />
        </label>
      </div>
      {!valid && <span className="adm-field-error">Enter a whole number, zero or more.</span>}
    </Dialog>
  )
}
