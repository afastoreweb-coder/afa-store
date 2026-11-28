import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { DragEvent } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, CheckCircle2, ChevronDown, ExternalLink, Eye, Home, Image as ImageIcon, Info, Layers, Monitor, MoreVertical, RefreshCw, UploadCloud, X } from 'lucide-react'
import AdminLayout from '../components/AdminLayout'
import AdminGate from '../components/AdminGate'
import ConfirmDialog from '../components/products/ConfirmDialog'
import { HERO_MAX_BYTES, listHeroPhones, replaceHeroPhone, validateHeroFile } from '../services/heroService'
import type { HeroFileCheck } from '../services/heroService'
import { HERO_POSITIONS } from '../../data/heroPhoneImages'
import type { HeroPhoneRecord, HeroPositionKey } from '../../data/heroPhoneImages'
import '../admin.css'
import './hero-section.css'

type Notice = { kind: 'ok' | 'error'; text: string } | null

/**
 * Live preview of the five-phone arrangement (1 large centre, 2 left, 2 right). Image slots use object-fit: contain,
 * so renders are never cropped or stretched. The slot geometry lives in hero-section.css (.hero-slot.*) and mirrors the
 * storefront hero; if the storefront Hero component exposes its layout, render it here instead so both stay identical.
 */
function HeroPreview({ images, pendingKey, pendingUrl }: { images: Record<HeroPositionKey, string | null>; pendingKey: HeroPositionKey | null; pendingUrl: string | null }) {
  return (
    <div className="hero-stage" aria-label="Hero section live preview">
      <div className="hero-glow" aria-hidden="true" />
      {HERO_POSITIONS.map(({ key, label }) => {
        const src = pendingKey === key && pendingUrl ? pendingUrl : images[key]
        return (
          <div key={key} className={`hero-slot ${key}${pendingKey === key && pendingUrl ? ' is-pending' : ''}`}>
            {src ? <img src={src} alt={label} draggable={false} /> : <div className="hero-slot-missing" title={`${label}: no image`}><ImageIcon size={20} /></div>}
          </div>
        )
      })}
    </div>
  )
}

function Manager() {
  const [records, setRecords] = useState<HeroPhoneRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [selected, setSelected] = useState<HeroPositionKey>('center')
  const [file, setFile] = useState<File | null>(null)
  const [fileUrl, setFileUrl] = useState<string | null>(null)
  const [check, setCheck] = useState<HeroFileCheck | null>(null)
  const [fileError, setFileError] = useState('')
  const [progress, setProgress] = useState<number | null>(null)
  const [confirm, setConfirm] = useState(false)
  const [notice, setNotice] = useState<Notice>(null)
  const [dragging, setDragging] = useState(false)
  const [menuKey, setMenuKey] = useState<HeroPositionKey | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const panelRef = useRef<HTMLElement>(null)
  const busy = progress !== null

  const load = useCallback(async () => {
    setLoading(true); setLoadError('')
    try { setRecords(await listHeroPhones()) }
    catch (e) { setLoadError(e instanceof Error ? e.message : 'Could not load hero images.') }
    finally { setLoading(false) }
  }, [])
  useEffect(() => { void load() }, [load])

  // Object URL for the chosen file (preview only); always released.
  useEffect(() => {
    if (!file) { setFileUrl(null); return }
    const u = URL.createObjectURL(file); setFileUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [file])

  useEffect(() => {
    if (!menuKey) return
    const close = () => setMenuKey(null)
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
    document.addEventListener('click', close); document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('click', close); document.removeEventListener('keydown', esc) }
  }, [menuKey])

  const byKey = useMemo(() => new Map(records.map((r) => [r.position_key, r])), [records])
  const images = useMemo(() => {
    const o = { center: null, left_1: null, left_2: null, right_1: null, right_2: null } as Record<HeroPositionKey, string | null>
    for (const r of records) o[r.position_key] = r.image_url
    return o
  }, [records])
  const current = byKey.get(selected)
  const selectedLabel = HERO_POSITIONS.find((p) => p.key === selected)?.label ?? ''

  const pick = async (f: File | null | undefined) => {
    if (!f) return
    setNotice(null); setFileError(''); setCheck(null); setFile(null)
    try { setCheck(await validateHeroFile(f)); setFile(f) }
    catch (e) { setFileError(e instanceof Error ? e.message : 'Invalid file.') }
  }
  const cancel = () => { setFile(null); setCheck(null); setFileError(''); setConfirm(false) }
  const onDrop = (e: DragEvent) => { e.preventDefault(); setDragging(false); if (!busy) void pick(e.dataTransfer.files?.[0]) }

  const save = async () => {
    if (!file || !current) return
    setConfirm(false); setNotice(null); setProgress(0)
    try {
      const saved = await replaceHeroPhone(current, file, setProgress)
      setRecords((rs) => rs.map((r) => (r.position_key === saved.position_key ? saved : r)))
      cancel()
      setNotice({ kind: 'ok', text: `${selectedLabel} updated. The homepage now shows the new image.` })
    } catch (e) {
      setNotice({ kind: 'error', text: e instanceof Error ? e.message : 'Could not replace the image. The existing image was kept.' })
    } finally { setProgress(null) }
  }
  const requestSave = () => { if (current?.image_url) setConfirm(true); else void save() }

  const choose = (key: HeroPositionKey, openPicker = false) => {
    setSelected(key); setMenuKey(null); setNotice(null)
    if (openPicker) { panelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); window.setTimeout(() => inputRef.current?.click(), 0) }
  }

  return <AdminLayout>
    <div className="hero-admin">
      <nav className="hero-crumbs" aria-label="Breadcrumb"><Link to="/admin" aria-label="Dashboard"><Home size={16} /></Link><span>›</span><Link to="/admin/homepage">Homepage Management</Link><span>›</span><strong>Hero Section</strong></nav>
      <div className="hero-head">
        <span className="hero-head-icon"><ImageIcon size={30} /></span>
        <div><h2>Hero Section</h2><p>Manage the 5 iPhone images in the homepage hero carousel.</p></div>
        <a className="hero-view" href="/" target="_blank" rel="noreferrer"><Eye size={16} /> View on Website <ExternalLink size={14} /></a>
      </div>

      {notice && <p className={`hero-notice ${notice.kind}`} role={notice.kind === 'error' ? 'alert' : 'status'}>{notice.kind === 'ok' ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}{notice.text}<button type="button" aria-label="Dismiss" onClick={() => setNotice(null)}><X size={14} /></button></p>}

      {loading ? <p className="adm-loading" role="status">Loading hero images…</p>
        : loadError ? <div className="adm-product-empty" role="alert"><AlertTriangle size={30} /><strong>Could not load hero images</strong><span>{loadError}</span><button type="button" className="adm-add-product" onClick={() => void load()}><RefreshCw size={16} /> Try again</button></div>
        : records.length === 0 ? <div className="adm-product-empty"><Layers size={30} /><strong>Hero positions not set up</strong><span>The homepage_hero_slots table has no rows for positions 0-4.</span></div>
        : <div className="hero-grid">
          <section className="hero-card hero-list" aria-label="Hero phones">
            <header><Layers size={24} /><div><h3>Hero Phones <span>({records.length} / 5)</span></h3><p>These 5 phones will be shown in the homepage hero section.</p></div></header>
            <ul>
              {HERO_POSITIONS.map(({ key, label }, i) => {
                const r = byKey.get(key); const active = !!r?.image_url
                return <li key={key} className={selected === key ? 'is-selected' : ''}>
                  <button type="button" className="hero-row" onClick={() => choose(key)} aria-pressed={selected === key}>
                    <span className="hero-num">{i + 1}</span>
                    <span className="hero-thumb">{r?.image_url ? <img src={r.image_url} alt="" draggable={false} /> : <ImageIcon size={18} />}</span>
                    <span className="hero-row-text"><strong>{label}</strong><small>{key === 'center' ? 'Recommended size: ' : ''}PNG (Transparent), 1:1 or 3:4</small></span>
                    <span className={`hero-badge ${active ? 'on' : 'off'}`}>{active ? 'Active' : 'Missing'}</span>
                  </button>
                  <div className="hero-menu-wrap">
                    <button type="button" className="hero-kebab" aria-label={`Actions for ${label}`} aria-haspopup="menu" aria-expanded={menuKey === key} onClick={(e) => { e.stopPropagation(); setMenuKey(menuKey === key ? null : key) }}><MoreVertical size={18} /></button>
                    {menuKey === key && <div className="hero-menu" role="menu"><button type="button" role="menuitem" onClick={() => choose(key, true)}><UploadCloud size={15} /> Replace image</button></div>}
                  </div>
                </li>
              })}
            </ul>
            <p className="hero-info"><Info size={20} /><span>Exactly 5 phones are used in the hero section. You can replace each image individually. The layout, size and animation will remain the same.</span></p>
          </section>

          <div className="hero-right">
            <section className="hero-card" aria-label="Live preview">
              <header><Monitor size={24} /><div><h3>Live Preview</h3><p>How the hero section looks on your website.</p></div></header>
              <HeroPreview images={images} pendingKey={file ? selected : null} pendingUrl={fileUrl} />
              {file && <p className="hero-pending">Previewing the new {selectedLabel} image. Not saved yet.</p>}
            </section>

            <section className="hero-card" aria-label="Replace phone image" ref={panelRef}>
              <header><ImageIcon size={24} /><div><h3>Replace Phone Image</h3><p>Update the selected phone with a new PNG image.</p></div></header>
              <div className="hero-replace">
                <div className={`hero-drop${dragging ? ' is-over' : ''}${file ? ' has-file' : ''}${fileError ? ' has-error' : ''}`}
                  onDragOver={(e) => { e.preventDefault(); if (!busy) setDragging(true) }} onDragLeave={() => setDragging(false)} onDrop={onDrop}>
                  <input ref={inputRef} type="file" hidden accept="image/png,image/webp" disabled={busy} onChange={(e) => { void pick(e.target.files?.[0]); e.currentTarget.value = '' }} />
                  {file && fileUrl ? <>
                    <img src={fileUrl} alt="Selected image preview" draggable={false} />
                    <span className="hero-file-meta">{file.name}<br />{check?.width}×{check?.height}px · {(file.size / 1048576).toFixed(2)} MB</span>
                    {!busy && <button type="button" className="hero-link" onClick={() => inputRef.current?.click()}>Choose a different image</button>}
                  </> : <>
                    <UploadCloud size={34} />
                    <strong>Drag &amp; drop an image here</strong>
                    <span>or <button type="button" className="hero-link" onClick={() => inputRef.current?.click()} disabled={busy}>click to browse</button></span>
                    <small>PNG, Transparent Background (Recommended: 1:1 or 3:4). WebP also accepted. Max {HERO_MAX_BYTES / 1048576} MB.</small>
                  </>}
                </div>
                <div className="hero-side">
                  <label htmlFor="hero-pos">Selected Position</label>
                  <div className="hero-select"><select id="hero-pos" value={selected} disabled={busy} onChange={(e) => choose(e.target.value as HeroPositionKey)}>{HERO_POSITIONS.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}</select><ChevronDown size={18} aria-hidden="true" /></div>
                  {fileError && <p className="hero-field-error" role="alert"><AlertTriangle size={14} /> {fileError}</p>}
                  {file && check?.transparent === false && <p className="hero-field-warn"><Info size={14} /> No transparent background detected. Transparent PNGs look best on the hero.</p>}
                  {busy && <div className="hero-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress ?? 0}><i style={{ width: `${progress}%` }} /><span>{progress! >= 100 ? 'Saving…' : `Uploading ${progress}%`}</span></div>}
                  <div className="hero-actions">
                    <button type="button" className="hero-cancel" onClick={cancel} disabled={busy || (!file && !fileError)}>Cancel</button>
                    <button type="button" className="hero-update" onClick={requestSave} disabled={!file || !current || busy}><UploadCloud size={18} /> {busy ? 'Updating…' : 'Update Phone'}</button>
                  </div>
                </div>
              </div>
            </section>
          </div>
        </div>}

      {confirm && <ConfirmDialog title="Replace phone image?" confirmLabel="Replace image" onConfirm={() => void save()} onCancel={() => setConfirm(false)}>
        <p>This replaces the current <strong>{selectedLabel}</strong> image on the homepage. The previous uploaded file is removed once the new one is saved.</p>
      </ConfirmDialog>}
    </div>
  </AdminLayout>
}

export default function HeroSection() { return <AdminGate><Manager /></AdminGate> }
