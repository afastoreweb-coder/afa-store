import { useEffect, useState } from 'react'
import { Dialog } from './ConfirmDialog'
import { statusLabel } from './categoryMeta'
import { SPEC_FIELDS } from '../../lib/specFields'
import { getPrivateDetails } from '../../services/productsService'
import { formatLkr } from '../../format'
import { stockOf } from '../../types/products'
import type { PrivateDetails, StoreProduct } from '../../types/products'

export default function DetailsDialog({ product, onClose, onEdit }: { product: StoreProduct; onClose: () => void; onEdit: () => void }) {
  const [priv, setPriv] = useState<PrivateDetails | null>(null)
  const [privError, setPrivError] = useState('')

  useEffect(() => {
    let alive = true
    getPrivateDetails(product.id).then((d) => { if (alive) setPriv(d) }).catch((e) => { if (alive) setPrivError(e instanceof Error ? e.message : 'Could not load private details.') })
    return () => { alive = false }
  }, [product.id])

  const specs = SPEC_FIELDS[product.category].filter((f) => product.specs[f.key])
  const row = (label: string, value: string | null | undefined) => (
    <div className="adm-detail-row"><dt>{label}</dt><dd>{value || '—'}</dd></div>
  )

  return (
    <Dialog title="Product details" wide onClose={onClose} footer={
      <>
        <button type="button" className="adm-modal-cancel" onClick={onClose}>Close</button>
        <button type="button" className="adm-add-product" onClick={onEdit}>Edit product</button>
      </>
    }>
      <div className="adm-detail-top">
        {product.main_image_url ? <img src={product.main_image_url} alt="" /> : <span className="adm-detail-noimg" aria-hidden="true" />}
        <div>
          <h3>{product.name}</h3>
          <p>{[product.brand_name, product.category].filter(Boolean).join(' · ')}</p>
        </div>
      </div>
      <dl className="adm-detail-grid">
        {row('Model number', product.model_number)}
        {row('Selling price', formatLkr(product.selling_price_lkr))}
        {row('Original price', product.original_price_lkr === null ? null : formatLkr(product.original_price_lkr))}
        {row('Total stock', String(stockOf(product)))}
        {row('Status', statusLabel(product.status))}
        {row('Website visibility', product.is_visible ? 'Visible' : 'Hidden')}
      </dl>
      {product.variants.length > 0 && (
        <>
          <h4>Variants</h4>
          <ul className="adm-detail-list">
            {product.variants.map((v) => (
              <li key={v.id}><span>{[v.label, v.colour].filter(Boolean).join(' · ') || 'Default'}{v.sku ? ` · ${v.sku}` : ''}</span><b>{formatLkr(v.selling_price_lkr)} · {v.stock_quantity} in stock</b></li>
            ))}
          </ul>
        </>
      )}
      {specs.length > 0 && (
        <>
          <h4>Specifications</h4>
          <dl className="adm-detail-grid">{specs.map((f) => row(f.label, product.specs[f.key]))}</dl>
        </>
      )}
      {(product.short_description || product.full_description) && (
        <>
          <h4>Description</h4>
          {product.short_description && <p className="adm-detail-text">{product.short_description}</p>}
          {product.full_description && <p className="adm-detail-text">{product.full_description}</p>}
        </>
      )}
      <h4>Private (owner only)</h4>
      {privError ? <p className="adm-field-error">{privError}</p> : !priv ? <p className="adm-form-hint">Loading…</p> : (
        <dl className="adm-detail-grid">
          {row('Purchase cost', priv.purchase_cost_lkr ? formatLkr(Number(priv.purchase_cost_lkr)) : null)}
          {row('Purchase details', priv.purchase_details)}
          {row('Supplier', priv.supplier_information)}
          {row('Admin description', priv.admin_description)}
          {row('Private notes', priv.private_admin_notes)}
        </dl>
      )}
    </Dialog>
  )
}
