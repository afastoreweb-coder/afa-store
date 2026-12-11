import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Star, Trash2, Upload } from 'lucide-react'
import { Dialog } from '../products/ConfirmDialog'
import SafeImage from '../SafeImage'
import { statusLabel } from '../products/categoryMeta'
import { formatLkr } from '../../format'
import { PHONE_CONDITIONS } from '../../types/preOwned'
import type { AdminPhone, PhonePatch } from '../../types/preOwned'
import type { ImageDraft, VideoChange } from '../../services/preOwnedService'
import VideoField from './VideoField'
import { newKey } from '../../types/products'

export type EditMode = 'details' | 'battery' | 'condition' | 'price' | 'stock'

const TITLES: Record<EditMode, string> = {
  details: 'Edit phone', battery: 'Update battery health', condition: 'Update condition', price: 'Change selling price', stock: 'Update stock quantity',
}

/** Shows only the fields for the chosen action. "Edit phone" shows them all. */
export function EditPhoneDialog({ phone, mode, busy, onSave, onCancel }: { phone: AdminPhone; mode: EditMode; busy: boolean; onSave: (patch: PhonePatch) => void; onCancel: () => void }) {
  const [v, setV] = useState({
    name: phone.name, storage: phone.storage, color: phone.color, imei: phone.imei ?? '',
    battery: phone.battery_health === null ? '' : String(phone.battery_health),
    condition: phone.physical_condition, price: String(phone.price_lkr),
    previous: phone.previous_price_lkr === null ? '' : String(phone.previous_price_lkr),
    stock: phone.stock_quantity === null ? '' : String(phone.stock_quantity),
  })
  const [error, setError] = useState('')
  const set = (k: keyof typeof v, value: string) => setV((s) => ({ ...s, [k]: value }))
  const show = (...modes: EditMode[]) => mode === 'details' || modes.includes(mode)

  const submit = () => {
    const patch: PhonePatch = {}
    if (show('battery')) {
      if (v.battery.trim() !== '' && (!/^\d+$/.test(v.battery.trim()) || Number(v.battery) > 100)) return setError('Battery health must be a whole number from 0 to 100, or blank if not recorded.')
      patch.battery_health = v.battery.trim() === '' ? null : Number(v.battery)
    }
    if (show('condition')) patch.physical_condition = v.condition
    if (show('price')) {
      if (v.price.trim() === '' || Number.isNaN(Number(v.price)) || Number(v.price) < 0) return setError('Enter a valid selling price in LKR.')
      if (v.previous.trim() !== '' && (Number.isNaN(Number(v.previous)) || Number(v.previous) < 0)) return setError('Original price must be a positive number.')
      patch.price_lkr = Number(v.price)
      patch.previous_price_lkr = v.previous.trim() === '' ? null : Number(v.previous)
    }
    if (show('stock')) {
      if (!/^\d+$/.test(v.stock.trim())) return setError('Stock must be a whole number, 0 or more.')
      patch.stock_quantity = Number(v.stock)
    }
    if (mode === 'details') {
      if (!v.name.trim()) return setError('Enter the phone model.')
      if (v.imei.trim() !== '' && !/^\d{15}$/.test(v.imei.trim())) return setError('An IMEI has 15 digits.')
      patch.name = v.name.trim(); patch.storage = v.storage.trim(); patch.color = v.color.trim(); patch.imei = v.imei.trim() || null
    }
    setError('')
    onSave(patch)
  }

  return (
    <Dialog title={`${TITLES[mode]} — ${phone.name}`} wide={mode === 'details'} onClose={onCancel} footer={
      <>
        <button type="button" className="adm-modal-cancel" onClick={onCancel} disabled={busy}>Cancel</button>
        <button type="button" className="adm-add-product" onClick={submit} disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
      </>
    }>
      <div className={`adm-form-grid adm-dialog-form${mode === 'details' ? '' : ' single'}`}>
        {mode === 'details' && (
          <>
            <label>Model / product name<input value={v.name} onChange={(e) => set('name', e.target.value)} /></label>
            <label>Storage capacity<input value={v.storage} onChange={(e) => set('storage', e.target.value)} placeholder="e.g. 256 GB" /></label>
            <label>Colour<input value={v.color} onChange={(e) => set('color', e.target.value)} /></label>
            <label>IMEI number (optional)<input inputMode="numeric" value={v.imei} onChange={(e) => set('imei', e.target.value)} /></label>
          </>
        )}
        {show('battery') && <label>Battery health (%)<input inputMode="numeric" value={v.battery} onChange={(e) => set('battery', e.target.value)} placeholder="Leave blank if not recorded" /></label>}
        {show('condition') && (
          <label>Phone condition
            <select value={v.condition} onChange={(e) => set('condition', e.target.value)}>
              {!PHONE_CONDITIONS.some((c) => c === v.condition) && <option value={v.condition}>{v.condition || 'Not set'}</option>}
              {PHONE_CONDITIONS.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
        )}
        {show('price') && (
          <>
            <label>Selling price (LKR)<input inputMode="decimal" value={v.price} onChange={(e) => set('price', e.target.value)} /></label>
            <label>Original price (optional)<input inputMode="decimal" value={v.previous} onChange={(e) => set('previous', e.target.value)} /></label>
          </>
        )}
        {show('stock') && <label>Stock quantity<input inputMode="numeric" value={v.stock} onChange={(e) => set('stock', e.target.value)} /></label>}
      </div>
      {error && <p className="adm-field-error" role="alert">{error}</p>}
    </Dialog>
  )
}

export function PhoneDetailsDialog({ phone, onClose, onEdit }: { phone: AdminPhone; onClose: () => void; onEdit: () => void }) {
  const row = (label: string, value: string | null | undefined) => <div className="adm-detail-row"><dt>{label}</dt><dd>{value || '—'}</dd></div>
  return (
    <Dialog title="Phone details" wide onClose={onClose} footer={
      <>
        <button type="button" className="adm-modal-cancel" onClick={onClose}>Close</button>
        <button type="button" className="adm-add-product" onClick={onEdit}>Edit phone</button>
      </>
    }>
      <div className="adm-detail-top">
        <SafeImage src={phone.images[0]?.src} fallback={<span className="adm-detail-noimg" aria-hidden="true" />} />
        <div><h3>{phone.name}</h3><p>{[phone.storage, phone.color].filter(Boolean).join(' · ')}</p></div>
      </div>
      <dl className="adm-detail-grid">
        {row('IMEI', phone.imei)}
        {row('Selling price', formatLkr(phone.price_lkr))}
        {row('Original price', phone.previous_price_lkr === null ? null : formatLkr(phone.previous_price_lkr))}
        {row('Battery health', phone.battery_health === null ? null : `${phone.battery_health}%`)}
        {row('Condition', phone.physical_condition)}
        {row('Warranty', phone.warranty)}
        {row('SIM type', phone.sim)}
        {row('Stock', phone.stock_quantity === null ? null : String(phone.stock_quantity))}
        {row('Availability', phone.availability === 'in_stock' ? 'In stock' : phone.availability === 'sold' ? 'Sold' : 'Reserved')}
        {row('Status', statusLabel(phone.status))}
      </dl>
      {phone.description && <p className="adm-form-hint" style={{ whiteSpace: 'pre-line' }}>{phone.description}</p>}
      {phone.images.length > 1 && <div className="adm-images">{phone.images.map((i, n) => <figure key={`${i.src}${n}`} className="adm-image-tile"><img src={i.src} alt="" /></figure>)}</div>}
    </Dialog>
  )
}

export function PhoneImagesDialog({ phone, busy, onSave, onCancel }: { phone: AdminPhone; busy: boolean; onSave: (images: ImageDraft[], video: VideoChange) => void; onCancel: () => void }) {
  const [video, setVideo] = useState<{ kind: 'keep' } | { kind: 'remove' } | { kind: 'set'; file: File; src: string }>({ kind: 'keep' })
  const [images, setImages] = useState<ImageDraft[]>(() => phone.images.map((i) => ({ key: newKey(), src: i.src, label: i.label })))
  const [error, setError] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)
  const ref = useRef(images)
  ref.current = images
  const videoRef = useRef(video)
  videoRef.current = video
  useEffect(() => () => { ref.current.forEach((i) => { if (i.file) URL.revokeObjectURL(i.src) }); if (videoRef.current.kind === 'set') URL.revokeObjectURL(videoRef.current.src) }, [])

  const dropPending = () => { if (videoRef.current.kind === 'set') URL.revokeObjectURL(videoRef.current.src) }
  const pickVideo = (file: File) => { dropPending(); setVideo({ kind: 'set', file, src: URL.createObjectURL(file) }) }
  // Removing a video that was only just picked goes back to what is saved; removing the saved one marks it for deletion.
  const removeVideo = () => { dropPending(); setVideo(phone.video_url ? { kind: 'remove' } : { kind: 'keep' }) }
  const shownVideo = video.kind === 'set' ? video.src : video.kind === 'remove' ? null : phone.video_url
  const change: VideoChange = video.kind === 'set' ? { kind: 'set', file: video.file } : video.kind === 'remove' ? { kind: 'remove' } : { kind: 'keep' }

  const add = (files: FileList | null) => {
    if (!files) return
    const next: ImageDraft[] = []
    const rejected: string[] = []
    for (const f of Array.from(files)) {
      if (!f.type.startsWith('image/') || f.size > 8 * 1024 * 1024) rejected.push(f.name)
      else next.push({ key: newKey(), src: URL.createObjectURL(f), file: f })
    }
    setError(rejected.length ? `Skipped ${rejected.join(', ')}: images only, up to 8 MB each.` : '')
    setImages((s) => [...s, ...next])
    if (fileRef.current) fileRef.current.value = ''
  }
  const move = (i: number, to: number) => setImages((s) => {
    if (to < 0 || to >= s.length) return s
    const c = [...s]; const [x] = c.splice(i, 1); c.splice(to, 0, x); return c
  })
  const remove = (key: string) => setImages((s) => { const g = s.find((i) => i.key === key); if (g?.file) URL.revokeObjectURL(g.src); return s.filter((i) => i.key !== key) })

  return (
    <Dialog title={`Manage images & video — ${phone.name}`} wide onClose={onCancel} footer={
      <>
        <button type="button" className="adm-modal-cancel" onClick={onCancel} disabled={busy}>Cancel</button>
        <button type="button" className="adm-add-product" onClick={() => onSave(images, change)} disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button>
      </>
    }>
      <div className="adm-images">
        {images.map((img, i) => (
          <figure key={img.key} className={`adm-image-tile${i === 0 ? ' main' : ''}`}>
            <img src={img.src} alt="" />
            {i === 0 && <figcaption>Main</figcaption>}
            <div className="adm-image-tools">
              <button type="button" aria-label="Set as main image" disabled={i === 0} onClick={() => move(i, 0)}><Star size={15} /></button>
              <button type="button" aria-label="Move earlier" disabled={i === 0} onClick={() => move(i, i - 1)}><ArrowLeft size={15} /></button>
              <button type="button" aria-label="Move later" disabled={i === images.length - 1} onClick={() => move(i, i + 1)}><ArrowRight size={15} /></button>
              <button type="button" aria-label="Remove image" onClick={() => remove(img.key)}><Trash2 size={15} /></button>
            </div>
          </figure>
        ))}
        <button type="button" className="adm-image-add" onClick={() => fileRef.current?.click()}><Upload size={22} /><span>Upload images</span></button>
        <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => add(e.target.files)} />
      </div>
      <p className="adm-form-hint">The first image is the main photo. Use the star to choose another and the arrows to reorder.</p>
      {error && <p className="adm-field-error" role="alert">{error}</p>}
      <h3 className="adm-po-sub">Product video (optional)</h3>
      <VideoField src={shownVideo} onPick={pickVideo} onRemove={removeVideo} disabled={busy} />
    </Dialog>
  )
}
