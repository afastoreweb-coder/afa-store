import { useState } from 'react'
import { Dialog } from './ConfirmDialog'
import type { StoreProduct } from '../../types/products'

interface Props {
  product: StoreProduct
  busy: boolean
  onSave: (stock: Record<string, number>) => void
  onCancel: () => void
  onEditVariants: () => void
}

export default function StockDialog({ product, busy, onSave, onCancel, onEditVariants }: Props) {
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(product.variants.map((v) => [v.id, String(v.stock_quantity)])))
  const invalid = product.variants.some((v) => !/^\d+$/.test(values[v.id] ?? ''))

  return (
    <Dialog title={`Update stock — ${product.name}`} onClose={onCancel} footer={
      product.variants.length ? (
        <>
          <button type="button" className="adm-modal-cancel" onClick={onCancel} disabled={busy}>Cancel</button>
          <button type="button" className="adm-add-product" disabled={busy || invalid}
            onClick={() => onSave(Object.fromEntries(product.variants.map((v) => [v.id, Number(values[v.id])])))}>
            {busy ? 'Saving…' : 'Save stock'}
          </button>
        </>
      ) : (
        <>
          <button type="button" className="adm-modal-cancel" onClick={onCancel}>Close</button>
          <button type="button" className="adm-add-product" onClick={onEditVariants}>Add a variant</button>
        </>
      )
    }>
      {product.variants.length === 0 ? (
        <p className="adm-form-hint">This product has no variants yet. Add a variant (storage or configuration) to track stock.</p>
      ) : (
        <div className="adm-stock-edit">
          {product.variants.map((v) => (
            <label key={v.id}>
              <span>{[v.label, v.colour].filter(Boolean).join(' · ') || 'Default variant'}</span>
              <input inputMode="numeric" value={values[v.id] ?? ''} onChange={(e) => setValues((s) => ({ ...s, [v.id]: e.target.value }))} aria-invalid={!/^\d+$/.test(values[v.id] ?? '')} />
            </label>
          ))}
          {invalid && <p className="adm-field-error">Stock must be a whole number, 0 or more.</p>}
        </div>
      )}
    </Dialog>
  )
}
