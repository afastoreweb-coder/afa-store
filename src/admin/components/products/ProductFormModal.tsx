import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, Eye, Plus, Star, Trash2, Upload, X } from 'lucide-react'
import SafeImage from '../SafeImage'
import HighlightsEditor from './HighlightsEditor'
import ProductPreview from './ProductPreview'
import SpecificationsEditor from './SpecificationsEditor'
import { createProduct, getPrivateDetails, updateProduct } from '../../services/productsService'
import { emptyDraft, emptyVariant, newKey, PRODUCT_CATEGORIES } from '../../types/products'
import type { ImageDraft, ProductCategory, ProductDraft, ProductStatus, StoreProduct, VariantDraft } from '../../types/products'

interface Props {
  /** Present when editing. */
  product?: StoreProduct
  /** Scrolls straight to the image section ("Manage images"). */
  focusImages?: boolean
  /** Category to pre-select when adding from a filtered view. */
  defaultCategory?: ProductCategory
  onClose: () => void
  onSaved: (message: string) => void
}

const MAX_IMAGE_MB = 8

function draftFromProduct(p: StoreProduct): ProductDraft {
  const base = String(p.selling_price_lkr)
  const variants: VariantDraft[] = p.variants.map((v) => ({
    key: newKey(), id: v.id, label: v.label, colour: v.colour,
    price: String(v.selling_price_lkr) === base ? '' : String(v.selling_price_lkr),
    stock: String(v.stock_quantity), sku: v.sku,
  }))
  return {
    ...emptyDraft(p.category),
    brand_name: p.brand_name, name: p.name, model_number: p.model_number ?? '', condition: p.condition,
    selling_price_lkr: base, original_price_lkr: p.original_price_lkr === null ? '' : String(p.original_price_lkr),
    variants: variants.length ? variants : [emptyVariant()],
    images: p.images.map((url): ImageDraft => ({ key: newKey(), url })),
    short_description: p.short_description ?? '', full_description: p.full_description ?? '',
    specs: p.specs.map((x) => ({ ...x, key: newKey() })),
    highlights: p.highlights.map((h) => ({ ...h, key: newKey() })),
    status: p.status, is_visible: p.is_visible,
  }
}

export default function ProductFormModal({ product, focusImages, defaultCategory, onClose, onSaved }: Props) {
  const editing = Boolean(product)
  const [draft, setDraft] = useState<ProductDraft>(() => (product ? draftFromProduct(product) : emptyDraft(defaultCategory)))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [privateLoading, setPrivateLoading] = useState(editing)
  const [showPreview, setShowPreview] = useState(false)
  const imagesRef = useRef<HTMLHeadingElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const draftRef = useRef(draft)
  draftRef.current = draft

  useEffect(() => {
    if (!product) return
    let alive = true
    getPrivateDetails(product.id)
      .then((priv) => { if (alive) setDraft((d) => ({ ...d, private: priv })) })
      .catch((e) => { if (alive) setError(e instanceof Error ? e.message : 'Could not load private details.') })
      .finally(() => { if (alive) setPrivateLoading(false) })
    return () => { alive = false }
  }, [product])

  useEffect(() => { if (focusImages) imagesRef.current?.scrollIntoView({ block: 'start' }) }, [focusImages])

  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && !saving) onClose() }
    document.addEventListener('keydown', esc)
    return () => document.removeEventListener('keydown', esc)
  }, [onClose, saving])

  // Release preview URLs of newly picked files when the modal closes.
  useEffect(() => () => { draftRef.current.images.forEach((i) => { if (i.file) URL.revokeObjectURL(i.url) }) }, [])

  const set = <K extends keyof ProductDraft>(key: K, value: ProductDraft[K]) => setDraft((d) => ({ ...d, [key]: value }))
  const setPrivate = (key: keyof ProductDraft['private'], value: string) => setDraft((d) => ({ ...d, private: { ...d.private, [key]: value } }))
  const setVariant = (key: string, patch: Partial<VariantDraft>) => setDraft((d) => ({ ...d, variants: d.variants.map((v) => (v.key === key ? { ...v, ...patch } : v)) }))

  const addFiles = (files: FileList | null) => {
    if (!files) return
    const next: ImageDraft[] = []
    const rejected: string[] = []
    for (const f of Array.from(files)) {
      if (!f.type.startsWith('image/') || f.size > MAX_IMAGE_MB * 1024 * 1024) rejected.push(f.name)
      else next.push({ key: newKey(), url: URL.createObjectURL(f), file: f })
    }
    if (rejected.length) setError(`Skipped ${rejected.join(', ')}: images only, up to ${MAX_IMAGE_MB} MB each.`)
    if (next.length) setDraft((d) => ({ ...d, images: [...d.images, ...next] }))
    if (fileRef.current) fileRef.current.value = ''
  }
  const moveImage = (index: number, to: number) => setDraft((d) => {
    if (to < 0 || to >= d.images.length) return d
    const images = [...d.images]
    const [item] = images.splice(index, 1)
    images.splice(to, 0, item)
    return { ...d, images }
  })
  const removeImage = (key: string) => setDraft((d) => {
    const gone = d.images.find((i) => i.key === key)
    if (gone?.file) URL.revokeObjectURL(gone.url)
    return { ...d, images: d.images.filter((i) => i.key !== key) }
  })

  const validate = (publish: boolean): string => {
    if (!draft.name.trim()) return 'Enter a product name.'
    const price = Number(draft.selling_price_lkr)
    if (draft.selling_price_lkr.trim() === '' || Number.isNaN(price) || price < 0) return 'Enter a valid selling price in LKR.'
    if (publish && !draft.brand_name.trim()) return 'Enter a brand name before publishing.'
    if (draft.original_price_lkr.trim() !== '' && (Number.isNaN(Number(draft.original_price_lkr)) || Number(draft.original_price_lkr) < 0)) return 'Original price must be a positive number.'
    if (draft.private.purchase_cost_lkr.trim() !== '' && (Number.isNaN(Number(draft.private.purchase_cost_lkr)) || Number(draft.private.purchase_cost_lkr) < 0)) return 'Purchase cost must be a positive number.'
    if (draft.variants.length === 0) return 'Add at least one variant.'
    for (const v of draft.variants) {
      if (!/^\d+$/.test(v.stock.trim())) return 'Stock quantity must be a whole number, 0 or more.'
      if (v.price.trim() !== '' && (Number.isNaN(Number(v.price)) || Number(v.price) < 0)) return 'Variant prices must be positive numbers.'
    }
    return ''
  }

  const submit = async (status: ProductStatus) => {
    const problem = validate(status === 'published')
    if (problem) { setError(problem); return }
    setSaving(true); setError('')
    try {
      if (product) await updateProduct(product, draft, status)
      else await createProduct(draft, status)
      onSaved(product ? `${draft.name.trim()} was updated.` : status === 'published' ? `${draft.name.trim()} was published.` : `${draft.name.trim()} was saved as a draft.`)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save the product.')
      setSaving(false)
    }
  }

  const title = editing ? 'Edit Product' : 'Add New Product'

  return (
    <div className="adm-modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget && !saving) onClose() }}>
      <section className="adm-product-modal" role="dialog" aria-modal="true" aria-labelledby="product-form-title">
        <div className="adm-modal-head">
          <div><h2 id="product-form-title">{title}</h2><p>{editing ? 'Update product information, stock and images.' : 'Enter product information for your store catalogue.'}</p></div>
          <button type="button" onClick={onClose} aria-label="Close" disabled={saving}><X /></button>
        </div>

        <div className="adm-product-form">
          {error && <div className="adm-product-error" role="alert">{error}<button type="button" onClick={() => setError('')} aria-label="Dismiss"><X size={16} /></button></div>}

          <h3>Basic information</h3>
          <div className="adm-form-grid">
            <label>Brand name<input value={draft.brand_name} onChange={(e) => set('brand_name', e.target.value)} /></label>
            <label>Product name<input value={draft.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. iPhone 17 Pro Max" /></label>
            <label>Category
              <select value={draft.category} onChange={(e) => set('category', e.target.value as ProductCategory)}>
                {PRODUCT_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </label>
            <label>Model number<input value={draft.model_number} onChange={(e) => set('model_number', e.target.value)} /></label>
            <label>Product condition
              <select value={draft.condition} onChange={() => undefined} disabled><option value="brand_new">Brand new</option></select>
            </label>
          </div>

          <h3>Pricing</h3>
          <div className="adm-form-grid three">
            <label>Selling price (LKR)<input inputMode="decimal" value={draft.selling_price_lkr} onChange={(e) => set('selling_price_lkr', e.target.value)} /></label>
            <label>Original price (optional)<input inputMode="decimal" value={draft.original_price_lkr} onChange={(e) => set('original_price_lkr', e.target.value)} /></label>
            <label>Purchase cost (private)<input inputMode="decimal" value={draft.private.purchase_cost_lkr} onChange={(e) => setPrivate('purchase_cost_lkr', e.target.value)} disabled={privateLoading} /></label>
          </div>

          <h3>Product variants</h3>
          <div className="adm-variants">
            <div className="adm-variant-head" aria-hidden="true"><span>Storage / configuration</span><span>Colour</span><span>Price (LKR)</span><span>Stock</span><span>SKU</span><span /></div>
            {draft.variants.map((v) => (
              <div className="adm-variant-row" key={v.key}>
                <input aria-label="Storage or configuration" value={v.label} onChange={(e) => setVariant(v.key, { label: e.target.value })} placeholder="e.g. 256 GB" />
                <input aria-label="Colour" value={v.colour} onChange={(e) => setVariant(v.key, { colour: e.target.value })} placeholder="e.g. Natural Titanium" />
                <input aria-label="Variant price in LKR" inputMode="decimal" value={v.price} onChange={(e) => setVariant(v.key, { price: e.target.value })} placeholder="Default" />
                <input aria-label="Stock quantity" inputMode="numeric" value={v.stock} onChange={(e) => setVariant(v.key, { stock: e.target.value })} />
                <input aria-label="SKU" value={v.sku} onChange={(e) => setVariant(v.key, { sku: e.target.value })} />
                <button type="button" className="adm-icon-btn" aria-label="Remove variant" disabled={draft.variants.length === 1} onClick={() => set('variants', draft.variants.filter((x) => x.key !== v.key))}><Trash2 size={17} /></button>
              </div>
            ))}
            <button type="button" className="adm-link-btn" onClick={() => set('variants', [...draft.variants, emptyVariant()])}><Plus size={16} /> Add variant</button>
          </div>

          <h3 ref={imagesRef}>Product images</h3>
          <div className="adm-images">
            {draft.images.map((img, i) => (
              <figure key={img.key} className={`adm-image-tile${i === 0 ? ' main' : ''}`}>
                <SafeImage src={img.url} fallback={<span className="adm-detail-noimg" aria-hidden="true" />} />
                {i === 0 && <figcaption>Main</figcaption>}
                <div className="adm-image-tools">
                  <button type="button" aria-label="Set as main image" title="Set as main" disabled={i === 0} onClick={() => moveImage(i, 0)}><Star size={15} /></button>
                  <button type="button" aria-label="Move earlier" title="Move earlier" disabled={i === 0} onClick={() => moveImage(i, i - 1)}><ArrowLeft size={15} /></button>
                  <button type="button" aria-label="Move later" title="Move later" disabled={i === draft.images.length - 1} onClick={() => moveImage(i, i + 1)}><ArrowRight size={15} /></button>
                  <button type="button" aria-label="Remove image" title="Remove" onClick={() => removeImage(img.key)}><Trash2 size={15} /></button>
                </div>
              </figure>
            ))}
            <button type="button" className="adm-image-add" onClick={() => fileRef.current?.click()}><Upload size={22} /><span>Upload images</span></button>
            <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => addFiles(e.target.files)} />
          </div>
          <p className="adm-form-hint">The first image is the main product image. Use the star to choose a different one and the arrows to reorder.</p>

          <h3>Descriptions</h3>
          <label>Short description (shown on product cards)<input value={draft.short_description} onChange={(e) => set('short_description', e.target.value)} placeholder="One line, e.g. Titanium design. A18 Pro chip." /></label>
          <label>Product description (shown on the product page)
            <textarea rows={6} value={draft.full_description} onChange={(e) => set('full_description', e.target.value)} placeholder="Describe the product. Short or long text is fine; line breaks are kept." />
            <span className="adm-form-hint adm-count">{draft.full_description.trim().length} characters</span>
          </label>
          <label>Private admin description<textarea rows={2} value={draft.private.admin_description} onChange={(e) => setPrivate('admin_description', e.target.value)} disabled={privateLoading} /></label>

          <h3>{draft.category} specifications</h3>
          <SpecificationsEditor category={draft.category} items={draft.specs} onChange={(items) => set('specs', items)} />

          <h3>Product highlights</h3>
          <HighlightsEditor items={draft.highlights} onChange={(items) => set('highlights', items)} />

          <h3>Public page preview</h3>
          <button type="button" className="adm-link-btn" aria-expanded={showPreview} onClick={() => setShowPreview((v) => !v)}><Eye size={16} /> {showPreview ? 'Hide preview' : 'Show preview'}</button>
          {showPreview && <ProductPreview draft={draft} />}

          <h3>Website display</h3>
          <div className="adm-form-grid">
            <label>Publication status
              <select value={draft.status} onChange={(e) => set('status', e.target.value as ProductStatus)}>
                <option value="draft">Draft</option><option value="published">Published</option><option value="archived">Archived</option>
              </select>
            </label>
            <label className="adm-check-label"><input type="checkbox" checked={draft.is_visible} onChange={(e) => set('is_visible', e.target.checked)} /> Visible on website</label>
          </div>

          <h3>Internal information (owner only)</h3>
          <div className="adm-form-grid">
            <label>Supplier information<input value={draft.private.supplier_information} onChange={(e) => setPrivate('supplier_information', e.target.value)} disabled={privateLoading} /></label>
            <label>Purchase details<input value={draft.private.purchase_details} onChange={(e) => setPrivate('purchase_details', e.target.value)} placeholder="Invoice no., purchase date…" disabled={privateLoading} /></label>
          </div>
          <label>Private admin notes<textarea rows={2} value={draft.private.private_admin_notes} onChange={(e) => setPrivate('private_admin_notes', e.target.value)} disabled={privateLoading} /></label>
        </div>

        <div className="adm-modal-actions">
          <button type="button" className="adm-modal-cancel" onClick={onClose} disabled={saving}>Cancel</button>
          {editing ? (
            <>
              <button type="button" className="adm-add-product secondary" disabled={saving || privateLoading} onClick={() => void submit(draft.status)}>{saving ? 'Saving…' : 'Save changes'}</button>
              {draft.status !== 'published' && <button type="button" className="adm-add-product" disabled={saving || privateLoading} onClick={() => void submit('published')}><Check size={17} /> Publish</button>}
            </>
          ) : (
            <>
              <button type="button" className="adm-add-product secondary" disabled={saving} onClick={() => void submit('draft')}>Save as Draft</button>
              <button type="button" className="adm-add-product" disabled={saving} onClick={() => void submit('published')}>{saving ? 'Saving…' : <><Check size={17} /> Publish Product</>}</button>
            </>
          )}
        </div>
      </section>
    </div>
  )
}
