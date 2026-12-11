import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { DragEvent, KeyboardEvent as ReactKeyboardEvent } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, CheckCircle2, ChevronDown, ExternalLink, Eye, GripVertical, Home, Image as ImageIcon, Info, Laptop, Monitor, Pencil, Plus, RefreshCw, Trash2, UploadCloud, X } from 'lucide-react'
import AdminLayout from '../components/AdminLayout'
import AdminGate from '../components/AdminGate'
import ConfirmDialog from '../components/products/ConfirmDialog'
import { deletionMessage } from '../services/contentDeletion'
import {
  LAPTOP_MAX_BYTES, createLaptopPoster, deleteLaptopPoster, listLaptopPosters, reorderLaptopPosters,
  replaceLaptopPosterImage, setLaptopPosterPublished, updateLaptopPosterText, validateLaptopFile,
} from '../services/laptopService'
import type { LaptopFileCheck } from '../services/laptopService'
import { MAX_LAPTOP_POSTERS } from '../../data/laptopPosters'
import type { LaptopPoster } from '../../data/laptopPosters'
import '../admin.css'
import './laptop-display.css'

type Notice = { kind: 'ok' | 'error'; text: string } | null

/* ---------- file picking (validation + object-URL preview) ---------- */
function useFilePick() {
  const [file, setFile] = useState<File | null>(null)
  const [url, setUrl] = useState<string | null>(null)
  const [check, setCheck] = useState<LaptopFileCheck | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    if (!file) { setUrl(null); return }
    const u = URL.createObjectURL(file)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [file])
  const pick = useCallback(async (f: File | null | undefined) => {
    if (!f) return
    setError(''); setCheck(null); setFile(null)
    try { setCheck(await validateLaptopFile(f)); setFile(f) }
    catch (e) { setError(e instanceof Error ? e.message : 'This file cannot be used.') }
  }, [])
  const reset = useCallback(() => { setFile(null); setCheck(null); setError('') }, [])
  return { file, url, check, error, pick, reset }
}

function DropZone({ file, url, check, error, busy, onPick }: { file: File | null; url: string | null; check: LaptopFileCheck | null; error: string; busy: boolean; onPick: (f: File | null | undefined) => void }) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)
  const onDrop = (e: DragEvent<HTMLDivElement>) => { e.preventDefault(); setOver(false); if (!busy) onPick(e.dataTransfer.files?.[0]) }
  return (
    <div className={`lap-drop${over ? ' is-over' : ''}${file ? ' has-file' : ''}${error ? ' has-error' : ''}`}
      onDragOver={(e) => { e.preventDefault(); if (!busy) setOver(true) }} onDragLeave={() => setOver(false)} onDrop={onDrop}>
      <input ref={inputRef} type="file" hidden accept="image/png,image/jpeg" disabled={busy} onChange={(e) => { onPick(e.target.files?.[0]); e.currentTarget.value = '' }} />
      {file && url ? <>
        <img src={url} alt="Selected image preview" draggable={false} />
        <span className="lap-file-meta">{file.name} · {check?.width}×{check?.height}px · {(file.size / 1048576).toFixed(2)} MB</span>
        {!busy && <button type="button" className="lap-link" onClick={() => inputRef.current?.click()}>Choose a different image</button>}
      </> : <>
        <UploadCloud size={32} />
        <strong>Drag &amp; drop an image here</strong>
        <span>or <button type="button" className="lap-link" onClick={() => inputRef.current?.click()} disabled={busy}>click to browse</button></span>
        <small>PNG or JPG • 1920 × 1080 (16:9)<br />Max {LAPTOP_MAX_BYTES / 1048576} MB</small>
      </>}
    </div>
  )
}

/**
 * Laptop preview: a clean MacBook frame whose 16:9 screen shows the poster. The frame is drawn in laptop-display.css
 * (flat, no glow). If the storefront exposes its MacBook component, render it here instead so both stay identical.
 */
function LaptopPreview({ shown, caption, dots, activeId, onDot }: { shown: string | null; caption: string; dots: LaptopPoster[]; activeId: string | null; onDot: (id: string) => void }) {
  return (
    <div className="lap-stage" aria-label="Laptop display preview">
      <div className="lap-device">
        <div className="lap-lid">
          <i className="lap-cam" aria-hidden="true" />
          <div className="lap-screen">
            {shown ? <img src={shown} alt="Poster shown on the laptop display" draggable={false} /> : <div className="lap-screen-empty"><ImageIcon size={30} /><span>No poster to preview</span></div>}
          </div>
        </div>
        <div className="lap-base" aria-hidden="true" />
      </div>
      {dots.length > 0 && <div className="lap-dots" role="tablist" aria-label="Published posters">
        {dots.map((p) => <button key={p.id} type="button" role="tab" aria-selected={p.id === activeId} aria-label={`Show ${p.title}`} className={p.id === activeId ? 'is-active' : ''} onClick={() => onDot(p.id)} />)}
      </div>}
      {caption && <p className="lap-caption">{caption}</p>}
    </div>
  )
}

/* ---------- add / edit dialog ---------- */
function PosterForm({ poster, count, nextOrder, onClose, onSaved }: { poster: LaptopPoster | null; count: number; nextOrder: number; onClose: () => void; onSaved: (p: LaptopPoster, isNew: boolean) => void }) {
  const [title, setTitle] = useState(poster?.title ?? '')
  const [desc, setDesc] = useState(poster?.description ?? '')
  const [progress, setProgress] = useState<number | null>(null)
  const [err, setErr] = useState('')
  const f = useFilePick()
  const busy = progress !== null
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape' && !busy) onClose() }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [busy, onClose])
  const canSave = title.trim().length > 0 && (poster ? true : !!f.file) && !busy
  const submit = async () => {
    if (!canSave) return
    setErr(''); setProgress(0)
    try {
      if (poster) onSaved(await updateLaptopPosterText(poster.id, { title, description: desc }), false)
      else onSaved(await createLaptopPoster({ title, description: desc, file: f.file as File, currentCount: count, nextOrder }, setProgress), true)
    } catch (e) { setErr(e instanceof Error ? e.message : 'Something went wrong.'); setProgress(null) }
  }
  return (
    <div className="lap-modal-wrap" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) onClose() }}>
      <div className="lap-modal" role="dialog" aria-modal="true" aria-labelledby="lap-form-title">
        <header><h3 id="lap-form-title">{poster ? 'Edit Poster' : 'Add Poster'}</h3><button type="button" className="lap-icon" onClick={onClose} disabled={busy} aria-label="Close"><X size={18} /></button></header>
        <div className="lap-form">
          <label htmlFor="lap-title">Title</label>
          <input id="lap-title" value={title} maxLength={60} disabled={busy} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. iPhone 18 Series" />
          <label htmlFor="lap-desc">Short description</label>
          <input id="lap-desc" value={desc} maxLength={120} disabled={busy} onChange={(e) => setDesc(e.target.value)} placeholder="One short line shown in the list" />
          {!poster && <>
            <label>Poster image</label>
            <DropZone file={f.file} url={f.url} check={f.check} error={f.error} busy={busy} onPick={(x) => void f.pick(x)} />
            {f.error && <p className="lap-field-error" role="alert"><AlertTriangle size={14} /> {f.error}</p>}
          </>}
          {poster && <p className="lap-hint">To change the image, use the Replace Poster panel.</p>}
          {busy && !poster && <div className="lap-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress ?? 0}><i style={{ width: `${progress}%` }} /><span>{(progress ?? 0) >= 100 ? 'Saving…' : `Uploading ${progress}%`}</span></div>}
          {err && <p className="lap-field-error" role="alert"><AlertTriangle size={14} /> {err}</p>}
          {!poster && <p className="lap-hint">New posters are saved as drafts. Turn on the switch to publish.</p>}
        </div>
        <footer>
          <button type="button" className="lap-cancel" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="button" className="lap-update" onClick={() => void submit()} disabled={!canSave}>{busy ? 'Saving…' : poster ? 'Save Changes' : 'Add Poster'}</button>
        </footer>
      </div>
    </div>
  )
}

/* ---------- page ---------- */
function Manager() {
  const [posters, setPosters] = useState<LaptopPoster[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [notice, setNotice] = useState<Notice>(null)
  const [rowBusy, setRowBusy] = useState(false)
  const [form, setForm] = useState<{ poster: LaptopPoster | null } | null>(null)
  const [deleting, setDeleting] = useState<LaptopPoster | null>(null)
  const [confirmReplace, setConfirmReplace] = useState(false)
  const [progress, setProgress] = useState<number | null>(null)
  const [dragId, setDragId] = useState<string | null>(null)
  const [overId, setOverId] = useState<string | null>(null)
  const rep = useFilePick()

  const load = useCallback(async () => {
    setLoading(true); setLoadError('')
    try { setPosters(await listLaptopPosters()) }
    catch (e) { setLoadError(e instanceof Error ? e.message : 'Could not load posters.') }
    finally { setLoading(false) }
  }, [])
  useEffect(() => { void load() }, [load])
  useEffect(() => {
    if (posters.length === 0) { if (selectedId) setSelectedId(null); return }
    if (!selectedId || !posters.some((p) => p.id === selectedId)) setSelectedId(posters[0].id)
  }, [posters, selectedId])

  const selected = useMemo(() => posters.find((p) => p.id === selectedId) ?? null, [posters, selectedId])
  const published = useMemo(() => posters.filter((p) => p.is_published), [posters])
  const busy = progress !== null
  const nextOrder = posters.reduce((m, p) => Math.max(m, p.display_order), 0) + 1
  const atMax = posters.length >= MAX_LAPTOP_POSTERS

  const ok = (text: string) => setNotice({ kind: 'ok', text })
  const fail = (e: unknown, fallback: string) => setNotice({ kind: 'error', text: e instanceof Error ? e.message : fallback })

  const replaceOne = (p: LaptopPoster) => setPosters((ps) => ps.map((x) => (x.id === p.id ? p : x)))

  const choose = (id: string) => { if (id !== selectedId) { setSelectedId(id); rep.reset() } }

  const togglePublish = async (p: LaptopPoster) => {
    if (rowBusy) return
    setRowBusy(true); setNotice(null)
    try { replaceOne(await setLaptopPosterPublished(p.id, !p.is_published)); ok(p.is_published ? `“${p.title}” is now a draft and hidden from the website.` : `“${p.title}” is now published.`) }
    catch (e) { fail(e, 'Could not change the publish status.') }
    finally { setRowBusy(false) }
  }

  const move = async (from: number, to: number) => {
    if (rowBusy || from === to || from < 0 || to < 0 || to >= posters.length) return
    const prev = posters
    const next = [...posters]
    const [m] = next.splice(from, 1)
    next.splice(to, 0, m)
    const renum = next.map((p, i) => ({ ...p, display_order: i + 1 }))
    setPosters(renum); setRowBusy(true); setNotice(null)
    try { await reorderLaptopPosters(renum.map((p) => p.id)); ok('Poster order saved.') }
    catch (e) { setPosters(prev); fail(e, 'Could not save the new order.') }
    finally { setRowBusy(false) }
  }

  const onHandleKey = (e: ReactKeyboardEvent, i: number) => {
    if (e.key === 'ArrowUp') { e.preventDefault(); void move(i, i - 1) }
    if (e.key === 'ArrowDown') { e.preventDefault(); void move(i, i + 1) }
  }

  const confirmDelete = async () => {
    const p = deleting
    if (!p || rowBusy) return // a second click while the first deletion runs does nothing
    setDeleting(null); setRowBusy(true); setNotice(null)
    try {
      const result = await deleteLaptopPoster(p.id)
      setPosters((ps) => ps.filter((x) => x.id !== p.id)) // the record is gone: update the screen immediately
      const message = deletionMessage(`“${p.title}”`, result)
      if (message.ok) ok(message.text.replace(/ was deleted\./, ' was deleted and removed from the website.'))
      else setNotice({ kind: 'error', text: message.text })
    }
    catch (e) { fail(e, `“${p.title}” was not deleted.`) }
    finally { setRowBusy(false) }
  }

  const doReplace = async () => {
    setConfirmReplace(false)
    if (!selected || !rep.file) return
    setNotice(null); setProgress(0)
    try { replaceOne(await replaceLaptopPosterImage(selected.id, selected.image_path, rep.file, setProgress)); rep.reset(); ok(`The image for “${selected.title}” was updated.`) }
    catch (e) { fail(e, 'Could not update the poster image.') }
    finally { setProgress(null) }
  }

  const onSaved = (p: LaptopPoster, isNew: boolean) => {
    setForm(null)
    if (isNew) { setPosters((ps) => [...ps, p]); setSelectedId(p.id); rep.reset(); ok(`“${p.title}” was added as a draft. Turn on its switch to publish it.`) }
    else { replaceOne(p); ok(`“${p.title}” was updated.`) }
  }

  const shownUrl = rep.url ?? selected?.image_url ?? null
  const caption = !selected ? '' : rep.url ? 'Previewing the new image. It is not saved until you click Update Poster.' : !selected.is_published ? 'Draft: this poster is not shown on the website.' : ''

  return <AdminLayout>
    <div className="lap-admin">
      <nav className="lap-crumbs" aria-label="Breadcrumb"><Link to="/admin" aria-label="Dashboard"><Home size={18} /></Link><span>›</span><span>Homepage Management</span><span>›</span><strong>Laptop Display</strong></nav>
      <div className="lap-head">
        <div className="lap-head-icon"><Laptop size={30} /></div>
        <div><h2>Laptop Display</h2><p>Manage the promotional posters shown inside the MacBook display on the homepage.</p></div>
        <a className="lap-view" href="/" target="_blank" rel="noreferrer"><Eye size={18} /> Preview on Website <ExternalLink size={14} /></a>
      </div>

      {notice && <div className={`lap-notice ${notice.kind}`} role={notice.kind === 'error' ? 'alert' : 'status'}>{notice.kind === 'ok' ? <CheckCircle2 size={18} /> : <AlertTriangle size={18} />}<span>{notice.text}</span><button type="button" onClick={() => setNotice(null)} aria-label="Dismiss"><X size={16} /></button></div>}

      {loading ? <div className="lap-state" role="status">Loading posters…</div>
        : loadError ? <div className="lap-state is-error" role="alert"><AlertTriangle size={22} /><p>{loadError}</p><p className="lap-hint">If the homepage_promotional_posters table or its description column is missing, run supabase/migrations/202611100001_homepage_promotional_posters.sql and 202611200001_unify_homepage_banners.sql.</p><button type="button" className="lap-cancel" onClick={() => void load()}><RefreshCw size={16} /> Try again</button></div>
        : <div className="lap-grid">
          <section className="lap-card lap-list" aria-label="Display posters">
            <header>
              <ImageIcon size={26} />
              <div><h3>Display Posters ({posters.length} / {MAX_LAPTOP_POSTERS})</h3><p>Add, edit or remove promotional posters for the laptop display. (Maximum {MAX_LAPTOP_POSTERS} posters)</p></div>
              <button type="button" className="lap-update lap-add" onClick={() => setForm({ poster: null })} disabled={atMax || rowBusy} title={atMax ? `Maximum of ${MAX_LAPTOP_POSTERS} posters reached` : undefined}><Plus size={18} /> Add Poster</button>
            </header>
            {posters.length === 0
              ? <div className="lap-empty"><ImageIcon size={30} /><strong>No posters yet</strong><span>Click Add Poster to upload the first promotional poster.</span></div>
              : <ul>
                {posters.map((p, i) => (
                  <li key={p.id} className={`${p.id === selectedId ? 'is-selected' : ''}${dragId === p.id ? ' is-dragging' : ''}${overId === p.id && dragId && dragId !== p.id ? ' is-over' : ''}`}
                    draggable={!rowBusy}
                    onDragStart={(e) => { setDragId(p.id); e.dataTransfer.effectAllowed = 'move' }}
                    onDragOver={(e) => { if (dragId) { e.preventDefault(); setOverId(p.id) } }}
                    onDragEnd={() => { setDragId(null); setOverId(null) }}
                    onDrop={(e) => { e.preventDefault(); const from = posters.findIndex((x) => x.id === dragId); setDragId(null); setOverId(null); if (from >= 0) void move(from, i) }}>
                    <button type="button" className="lap-grip" aria-label={`Reorder ${p.title}. Use the up and down arrow keys, or drag.`} onKeyDown={(e) => onHandleKey(e, i)}><GripVertical size={20} /></button>
                    <button type="button" className="lap-row" onClick={() => choose(p.id)} aria-pressed={p.id === selectedId}>
                      <span className="lap-thumb"><img src={p.image_url} alt="" draggable={false} loading="lazy" /></span>
                      <span className="lap-row-text"><strong>{p.title}</strong><small>{p.description || 'No description'}</small></span>
                    </button>
                    <span className={`lap-pill ${p.is_published ? 'is-pub' : 'is-draft'}`}>{p.is_published ? 'Published' : 'Draft'}</span>
                    <button type="button" role="switch" aria-checked={p.is_published} aria-label={`${p.is_published ? 'Unpublish' : 'Publish'} ${p.title}`} className={`lap-switch${p.is_published ? ' is-on' : ''}`} onClick={() => void togglePublish(p)} disabled={rowBusy}><i /></button>
                    <button type="button" className="lap-icon" aria-label={`Edit ${p.title}`} onClick={() => { choose(p.id); setForm({ poster: p }) }} disabled={rowBusy}><Pencil size={18} /></button>
                    <button type="button" className="lap-icon" aria-label={`Delete ${p.title}`} onClick={() => setDeleting(p)} disabled={rowBusy}><Trash2 size={18} /></button>
                  </li>
                ))}
              </ul>}
            <p className="lap-info"><Info size={18} /><span>Posters will rotate automatically inside the laptop display on the homepage. Recommended size: 1920 × 1080 (16:9) • PNG or JPG • Max {LAPTOP_MAX_BYTES / 1048576} MB.</span></p>
          </section>

          <div className="lap-right">
            <section className="lap-card" aria-label="Laptop display preview">
              <header><Monitor size={26} /><div><h3>Laptop Display Preview</h3><p>This is how the laptop display will look on your website.</p></div></header>
              <LaptopPreview shown={shownUrl} caption={caption} dots={published} activeId={selected?.is_published ? selected.id : null} onDot={choose} />
            </section>

            <section className="lap-card" aria-label="Replace poster">
              <header><ImageIcon size={26} /><div><h3>Replace Poster</h3><p>Update the selected promotional poster with a new image.</p></div></header>
              <div className="lap-replace">
                <DropZone file={rep.file} url={rep.url} check={rep.check} error={rep.error} busy={busy || !selected} onPick={(x) => void rep.pick(x)} />
                <div className="lap-side">
                  <label htmlFor="lap-sel">Selected Poster</label>
                  <div className="lap-select"><select id="lap-sel" value={selectedId ?? ''} disabled={busy || posters.length === 0} onChange={(e) => choose(e.target.value)}>{posters.length === 0 && <option value="">No posters</option>}{posters.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</select><ChevronDown size={18} aria-hidden="true" /></div>
                  {rep.error && <p className="lap-field-error" role="alert"><AlertTriangle size={14} /> {rep.error}</p>}
                  {busy && <div className="lap-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress ?? 0}><i style={{ width: `${progress}%` }} /><span>{(progress ?? 0) >= 100 ? 'Saving…' : `Uploading ${progress}%`}</span></div>}
                  <div className="lap-actions">
                    <button type="button" className="lap-cancel" onClick={rep.reset} disabled={busy || (!rep.file && !rep.error)}>Cancel</button>
                    <button type="button" className="lap-update" onClick={() => setConfirmReplace(true)} disabled={!rep.file || !selected || busy}><UploadCloud size={18} /> {busy ? 'Updating…' : 'Update Poster'}</button>
                  </div>
                </div>
              </div>
            </section>
          </div>
        </div>}

      {form && <PosterForm poster={form.poster} count={posters.length} nextOrder={nextOrder} onClose={() => setForm(null)} onSaved={onSaved} />}
      {deleting && <ConfirmDialog title="Delete poster?" confirmLabel="Delete poster" danger busy={rowBusy} onConfirm={() => void confirmDelete()} onCancel={() => setDeleting(null)}>
        <p>Permanently delete the homepage banner <strong>{deleting.title}</strong>? This cannot be undone.</p>
        <p>It is removed from the laptop display and from the database, and its image file is deleted from Supabase Storage unless another record still uses it.</p>
      </ConfirmDialog>}
      {confirmReplace && selected && <ConfirmDialog title="Replace poster image?" confirmLabel="Replace image" onConfirm={() => void doReplace()} onCancel={() => setConfirmReplace(false)}>
        <p>This replaces the current image for <strong>{selected.title}</strong>. The old image file is removed once the new one is saved.</p>
      </ConfirmDialog>}
    </div>
  </AdminLayout>
}

export default function LaptopDisplay() { return <AdminGate><Manager /></AdminGate> }
