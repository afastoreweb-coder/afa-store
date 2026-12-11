import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Star, Trash2, Upload, X } from 'lucide-react'
import { MAX_IMAGE_BYTES, validateNewPhone } from '../../services/preOwnedService'
import type { VideoChange } from '../../services/preOwnedService'
import { PHONE_CONDITIONS } from '../../types/preOwned'
import type { AdminPhone, NewPhoneErrors, NewPhoneInput, PhoneAvailability, PhoneStatus } from '../../types/preOwned'
import { newKey } from '../../types/products'
import VideoField from './VideoField'

interface Props {
  /** Existing model names, offered as suggestions. */
  modelSuggestions: string[]
  /** Add mode: saves a new phone. Throws with a readable message when it fails. */
  onCreate?: (input: NewPhoneInput) => Promise<void>
  /** Edit mode: pass the phone to edit and `onUpdate`. The same form is used, pre-filled, and saves onto the existing record. */
  phone?: AdminPhone
  onUpdate?: (phone: AdminPhone, input: NewPhoneInput, video: VideoChange) => Promise<void>
  onClose: () => void
}

const STORAGE_OPTIONS = ['64 GB', '128 GB', '256 GB', '512 GB', '1 TB']
const WARRANTY_OPTIONS = ['No warranty', '1 Month', '3 Months', '6 Months', '12 Months']
const SIM_OPTIONS = ['Nano SIM', 'Dual SIM (eSIM + Nano)', 'eSIM only', 'Dual Nano SIM']

/**
 * Add / Edit Pre-Owned Phone. One short form in six sections: Basic Information, Condition Information, Product Description,
 * Inventory, Images & Video, Private Information. Add mode hands the result to `onCreate`; edit mode (a `phone` is passed)
 * hands it to `onUpdate`, which saves onto the existing record.
 */
export default function AddPhoneModal({ modelSuggestions, onCreate, phone, onUpdate, onClose }: Props) {
  const editing = Boolean(phone)
  const [v, setV] = useState(() => ({
    name: phone?.name ?? '', storage: phone?.storage ?? '', color: phone?.color ?? '',
    price_lkr: phone ? String(phone.price_lkr) : '', previous_price_lkr: phone?.previous_price_lkr != null ? String(phone.previous_price_lkr) : '',
    battery_health: phone?.battery_health != null ? String(phone.battery_health) : '', physical_condition: phone?.physical_condition ?? '',
    warranty: phone?.warranty ?? '', sim: phone?.sim ?? '', description: phone?.description ?? '',
    release_year: phone?.release_year != null ? String(phone.release_year) : '', imei: phone?.imei ?? '',
    stock_quantity: phone ? String(phone.stock_quantity ?? 0) : '1',
    availability: (phone?.availability ?? 'in_stock') as PhoneAvailability, status: (phone?.status ?? 'draft') as PhoneStatus,
  }))
  const [images, setImages] = useState<NewPhoneInput['images']>(() => (phone ? phone.images.map((i) => ({ key: newKey(), src: i.src, label: i.label })) : []))
  /** A file chosen in this form (src is a local preview), or in edit mode 'remove' for the saved video. null = nothing chosen. */
  const [video, setVideo] = useState<{ src: string; file: File } | null>(null)
  const [videoRemoved, setVideoRemoved] = useState(false)
  const [errors, setErrors] = useState<NewPhoneErrors>({})
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const imagesRef = useRef(images)
  imagesRef.current = images
  const videoRef = useRef(video)
  videoRef.current = video
  const aliveRef = useRef(true)

  useEffect(() => () => { aliveRef.current = false; imagesRef.current.forEach((i) => { if (i.file) URL.revokeObjectURL(i.src) }); if (videoRef.current) URL.revokeObjectURL(videoRef.current.src) }, [])
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && !saving) onClose() }
    document.addEventListener('keydown', esc)
    return () => document.removeEventListener('keydown', esc)
  }, [onClose, saving])

  const models = useMemo(() => [...new Set(modelSuggestions)], [modelSuggestions])
  const set = <K extends keyof typeof v>(k: K, value: (typeof v)[K]) => {
    setV((s) => ({ ...s, [k]: value }))
    setErrors((e) => { const { [k as keyof NewPhoneErrors]: _drop, ...rest } = e; return rest })
  }
  const err = (k: keyof NewPhoneErrors) => errors[k] && <span className="adm-field-error" role="alert">{errors[k]}</span>

  const addFiles = (files: FileList | null) => {
    if (!files) return
    const next: NewPhoneInput['images'] = []
    const rejected: string[] = []
    for (const f of Array.from(files)) {
      if (!f.type.startsWith('image/') || f.size > MAX_IMAGE_BYTES) rejected.push(f.name)
      else next.push({ key: newKey(), src: URL.createObjectURL(f), file: f })
    }
    setErrors((e) => ({ ...e, images: rejected.length ? `Skipped ${rejected.join(', ')}: images only, up to 8 MB each.` : undefined }))
    if (next.length) setImages((s) => [...s, ...next])
    if (fileRef.current) fileRef.current.value = ''
  }
  const move = (i: number, to: number) => setImages((s) => {
    if (to < 0 || to >= s.length) return s
    const c = [...s]; const [x] = c.splice(i, 1); c.splice(to, 0, x); return c
  })
  const remove = (key: string) => setImages((s) => { const g = s.find((i) => i.key === key); if (g?.file) URL.revokeObjectURL(g.src); return s.filter((i) => i.key !== key) })

  const pickVideo = (file: File) => {
    setVideo((old) => { if (old) URL.revokeObjectURL(old.src); return { src: URL.createObjectURL(file), file } })
    setVideoRemoved(false)
    setErrors((e) => ({ ...e, video: undefined }))
  }
  const removeVideo = () => { setVideo((old) => { if (old) URL.revokeObjectURL(old.src); return null }); setVideoRemoved(Boolean(savedVideoUrl)) }

  const build = (): NewPhoneInput => ({
    name: v.name, storage: v.storage, color: v.color, price_lkr: v.price_lkr, previous_price_lkr: v.previous_price_lkr,
    battery_health: v.battery_health, physical_condition: v.physical_condition, warranty: v.warranty, sim: v.sim,
    description: v.description, release_year: v.release_year, imei: v.imei, stock_quantity: v.stock_quantity,
    availability: v.availability, status: v.status,
    images,
    video,
  })

  const savedVideoUrl = phone?.video_url ?? null
  const shownVideo = video ? video.src : videoRemoved ? null : savedVideoUrl

  const submit = async () => {
    const input = build()
    const found = validateNewPhone(input)
    setErrors(found)
    if (Object.keys(found).length) {
      setFormError('Please fix the highlighted fields.')
      requestAnimationFrame(() => document.querySelector('.adm-product-form [role="alert"].adm-field-error')?.scrollIntoView({ block: 'center', behavior: 'smooth' }))
      return
    }
    setFormError(''); setSaving(true)
    try {
      if (phone && onUpdate) {
        const change: VideoChange = video ? { kind: 'set', file: video.file } : videoRemoved ? { kind: 'remove' } : { kind: 'keep' }
        await onUpdate(phone, input, change)
      } else if (onCreate) await onCreate(input)
    } catch (e) {
      if (aliveRef.current) { setFormError(e instanceof Error ? e.message : 'Could not save the phone.'); setSaving(false) }
    }
  }

  const sold = v.availability === 'sold'

  return (
    <div className="adm-modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget && !saving) onClose() }}>
      <section className="adm-product-modal" role="dialog" aria-modal="true" aria-labelledby="add-phone-title">
        <div className="adm-modal-head">
          <div><h2 id="add-phone-title">{editing ? 'Edit Pre-Owned Phone' : 'Add Pre-Owned Phone'}</h2><p>{editing ? 'Update the phone\u2019s details. Changes appear on the website after saving.' : 'Enter the phone\u2019s details, a short description and photos.'}</p></div>
          <button type="button" onClick={onClose} aria-label="Close" disabled={saving}><X /></button>
        </div>

        <div className="adm-product-form">
          {formError && <div className="adm-product-error" role="alert">{formError}<button type="button" onClick={() => setFormError('')} aria-label="Dismiss"><X size={16} /></button></div>}

          <h3>1. Basic Information</h3>
          <div className="adm-form-grid">
            <label>iPhone model<input list="po-models" value={v.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. iPhone 14 Pro" aria-invalid={Boolean(errors.name)} />{err('name')}</label>
            <label>Storage capacity<input list="po-storage" value={v.storage} onChange={(e) => set('storage', e.target.value)} placeholder="e.g. 256 GB" aria-invalid={Boolean(errors.storage)} />{err('storage')}</label>
            <label>Colour<input value={v.color} onChange={(e) => set('color', e.target.value)} placeholder="e.g. Deep Purple" aria-invalid={Boolean(errors.color)} />{err('color')}</label>
            <label>Release year (optional)<input inputMode="numeric" value={v.release_year} onChange={(e) => set('release_year', e.target.value)} placeholder="e.g. 2022" />{err('release_year')}</label>
            <label>Selling price (LKR)<input inputMode="decimal" value={v.price_lkr} onChange={(e) => set('price_lkr', e.target.value)} aria-invalid={Boolean(errors.price_lkr)} />{err('price_lkr')}</label>
            <label>Previous price (optional)<input inputMode="decimal" value={v.previous_price_lkr} onChange={(e) => set('previous_price_lkr', e.target.value)} />{err('previous_price_lkr')}</label>
          </div>
          <datalist id="po-models">{models.map((m) => <option key={m} value={m} />)}</datalist>
          <datalist id="po-storage">{STORAGE_OPTIONS.map((m) => <option key={m} value={m} />)}</datalist>

          <h3 className="adm-po-section">2. Condition Information</h3>
          <div className="adm-form-grid">
            <label>Battery health (%)<input inputMode="numeric" value={v.battery_health} onChange={(e) => set('battery_health', e.target.value)} placeholder="0–100, blank if not recorded" aria-invalid={Boolean(errors.battery_health)} />{err('battery_health')}</label>
            <label>Physical condition
              <select value={v.physical_condition} onChange={(e) => set('physical_condition', e.target.value)} aria-invalid={Boolean(errors.physical_condition)}>
                <option value="">Select condition</option>
                {v.physical_condition && !PHONE_CONDITIONS.some((c) => c === v.physical_condition) && <option value={v.physical_condition}>{v.physical_condition}</option>}
                {PHONE_CONDITIONS.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>{err('physical_condition')}
            </label>
            <label>Warranty<input list="po-warranty" value={v.warranty} onChange={(e) => set('warranty', e.target.value)} placeholder="e.g. 3 Months" /></label>
            <label>SIM type<input list="po-sim" value={v.sim} onChange={(e) => set('sim', e.target.value)} placeholder="e.g. Dual SIM (eSIM + Nano)" /></label>
          </div>
          <datalist id="po-warranty">{WARRANTY_OPTIONS.map((m) => <option key={m} value={m} />)}</datalist>
          <datalist id="po-sim">{SIM_OPTIONS.map((m) => <option key={m} value={m} />)}</datalist>

          <h3 className="adm-po-section">3. Product Description</h3>
          <label>Description (shown to customers)
            <textarea rows={5} value={v.description} onChange={(e) => set('description', e.target.value)} placeholder="Overall condition, battery condition, any visible defects and other important details." />
          </label>

          <h3 className="adm-po-section">4. Inventory</h3>
          <div className="adm-form-grid three">
            <label>Stock quantity<input inputMode="numeric" value={sold ? '0' : v.stock_quantity} disabled={sold} onChange={(e) => set('stock_quantity', e.target.value)} aria-invalid={Boolean(errors.stock_quantity)} />{err('stock_quantity')}</label>
            <label>Availability
              <select value={v.availability} onChange={(e) => set('availability', e.target.value as PhoneAvailability)}>
                <option value="in_stock">In Stock</option><option value="reserved">Reserved</option><option value="sold">Sold</option>
              </select>
            </label>
            <label>Publication status
              <select value={v.status} onChange={(e) => set('status', e.target.value as PhoneStatus)}>
                <option value="draft">Draft</option><option value="published">Published</option>
                {v.status === 'archived' && <option value="archived">Archived</option>}
              </select>
            </label>
          </div>

          <h3 className="adm-po-section">5. Images &amp; Video</h3>
          <div className="adm-images">
            {images.map((img, i) => (
              <figure key={img.key} className={`adm-image-tile${i === 0 ? ' main' : ''}`}>
                <img src={img.src} alt="" />
                {i === 0 && <figcaption>Main</figcaption>}
                <div className="adm-image-tools">
                  <button type="button" aria-label="Set as main image" title="Set as main" disabled={i === 0} onClick={() => move(i, 0)}><Star size={15} /></button>
                  <button type="button" aria-label="Move earlier" title="Move earlier" disabled={i === 0} onClick={() => move(i, i - 1)}><ArrowLeft size={15} /></button>
                  <button type="button" aria-label="Move later" title="Move later" disabled={i === images.length - 1} onClick={() => move(i, i + 1)}><ArrowRight size={15} /></button>
                  <button type="button" aria-label="Remove image" title="Remove" onClick={() => remove(img.key)}><Trash2 size={15} /></button>
                </div>
              </figure>
            ))}
            <button type="button" className="adm-image-add" onClick={() => fileRef.current?.click()}><Upload size={22} /><span>Upload images</span></button>
            <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => addFiles(e.target.files)} />
          </div>
          <p className="adm-form-hint">The first image is the main photo. Use the star to choose another and the arrows to reorder. Images upload when you save.</p>
          {err('images')}
          <VideoField src={shownVideo} onPick={pickVideo} onRemove={removeVideo} error={errors.video} disabled={saving} />

          <h3 className="adm-po-section">6. Private Information</h3>
          <label>IMEI number (owner only)<input inputMode="numeric" maxLength={15} value={v.imei} onChange={(e) => set('imei', e.target.value.replace(/\D/g, ''))} placeholder="15 digits" aria-invalid={Boolean(errors.imei)} />
            <span className="adm-form-hint">Stored separately and never shown on the website.</span>{err('imei')}
          </label>
        </div>

        <div className="adm-modal-actions">
          <button type="button" className="adm-modal-cancel" onClick={onClose} disabled={saving}>Cancel</button>
          <button type="button" className="adm-add-product" onClick={() => void submit()} disabled={saving}>
            {saving
              ? (images.some((i) => i.file) || video ? 'Uploading & saving…' : 'Saving…')
              : editing ? 'Save Changes' : v.status === 'published' ? 'Add & Publish Phone' : 'Add Phone'}
          </button>
        </div>
      </section>
    </div>
  )
}
