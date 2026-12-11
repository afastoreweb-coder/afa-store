import { useCallback, useEffect, useState } from 'react'
import { ImagePlus, RefreshCw, Trash2, Upload, Eye, EyeOff, ArrowUp, ArrowDown, Play, Replace, Pencil } from 'lucide-react'
import AdminLayout from '../components/AdminLayout'
import AdminGate from '../components/AdminGate'
import { deleteCustomerPoster, EMPTY_CUSTOMER_DETAILS, listAllCustomerPosters, replaceCustomerPoster, REVIEW_NAME_MAX, REVIEW_TEXT_MAX, updateCustomerDetails, updateCustomerPoster, uploadCustomerPoster, validateCustomerDetails, type CustomerDetails, type CustomerPoster } from '../../data/customerPosters'
import HappyCustomers from '../../components/HappyCustomers'
import ConfirmDialog from '../components/products/ConfirmDialog'
import { deletionMessage } from '../services/contentDeletion'
import '../admin.css'
import './homepage-management.css'

const MAX_SIZE = 12 * 1024 * 1024
const TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif']
type Notice = { kind: 'ok' | 'error'; text: string } | null

/** Customer name / review / rating inputs, shared by "Upload" and "Edit". Nothing is pre-filled with sample text. */
function DetailsFields({ value, onChange, idPrefix }: { value: CustomerDetails; onChange: (v: CustomerDetails) => void; idPrefix: string }) {
  return <div className="afa-review-fields">
    <label htmlFor={`${idPrefix}-name`}>Customer name
      <input id={`${idPrefix}-name`} type="text" maxLength={REVIEW_NAME_MAX} value={value.customer_name} onChange={(e) => onChange({ ...value, customer_name: e.target.value })} placeholder="e.g. the customer's name" />
    </label>
    <label htmlFor={`${idPrefix}-rating`}>Customer rating
      <select id={`${idPrefix}-rating`} value={value.rating ?? ''} onChange={(e) => onChange({ ...value, rating: e.target.value === '' ? null : Number(e.target.value) })}>
        <option value="">No rating</option>
        {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} {n === 1 ? 'star' : 'stars'}</option>)}
      </select>
    </label>
    <label htmlFor={`${idPrefix}-review`} className="wide">Customer review
      <textarea id={`${idPrefix}-review`} maxLength={REVIEW_TEXT_MAX} rows={3} value={value.review_text} onChange={(e) => onChange({ ...value, review_text: e.target.value })} placeholder="The review the customer gave" />
      <small>{value.review_text.length} / {REVIEW_TEXT_MAX}</small>
    </label>
  </div>
}

function Manager() {
  const [items, setItems] = useState<CustomerPoster[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState<Notice>(null)
  const [busy, setBusy] = useState(false)
  const [preview, setPreview] = useState<CustomerPoster | null>(null)
  const [file, setFile] = useState<File | null>(null)
  const [showOrbitPreview, setShowOrbitPreview] = useState(false)
  const [newDetails, setNewDetails] = useState<CustomerDetails>(EMPTY_CUSTOMER_DETAILS)
  const [editing, setEditing] = useState<CustomerPoster | null>(null)
  const [deleteFor, setDeleteFor] = useState<CustomerPoster | null>(null)
  const [editDetails, setEditDetails] = useState<CustomerDetails>(EMPTY_CUSTOMER_DETAILS)
  const published = items.filter((p) => p.is_published).length

  const load = useCallback(async () => {
    setLoading(true); setError('')
    try { setItems(await listAllCustomerPosters()) }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not load customer posters.') }
    finally { setLoading(false) }
  }, [])
  useEffect(() => { void load() }, [load])

  const validate = (f: File) => {
    if (!TYPES.includes(f.type)) throw new Error('Choose a JPG, PNG, WebP or AVIF image.')
    if (f.size > MAX_SIZE) throw new Error('Image must be 12 MB or smaller.')
  }
  const run = async (work: () => Promise<void>, success: string) => {
    setBusy(true); setNotice(null)
    try { await work(); await load(); setNotice({ kind: 'ok', text: success }) }
    catch (e) { setNotice({ kind: 'error', text: e instanceof Error ? e.message : 'Action failed.' }) }
    finally { setBusy(false) }
  }
  const add = async () => {
    if (!file) return
    try { validate(file) } catch (e) { setNotice({ kind: 'error', text: e instanceof Error ? e.message : 'Invalid file.' }); return }
    if (published >= 10) { setNotice({ kind: 'error', text: 'You already have 10 published posters. Unpublish one before publishing another.' }); return }
    const problem = validateCustomerDetails(newDetails)
    if (problem) { setNotice({ kind: 'error', text: problem }); return }
    await run(() => uploadCustomerPoster(file, newDetails), 'Poster uploaded as a draft. Publish it when ready.')
    setFile(null); setNewDetails(EMPTY_CUSTOMER_DETAILS)
  }
  const openEdit = (p: CustomerPoster) => {
    setEditing(p)
    setEditDetails({ customer_name: p.customer_name ?? '', review_text: p.review_text ?? '', rating: p.rating })
  }
  const saveEdit = async () => {
    if (!editing) return
    const problem = validateCustomerDetails(editDetails)
    if (problem) { setNotice({ kind: 'error', text: problem }); return }
    await run(() => updateCustomerDetails(editing.id, editDetails), 'Customer details saved.')
    setEditing(null)
  }
  const confirmDeletePoster = async () => {
    const poster = deleteFor
    if (!poster || busy) return // a second click while the first deletion runs does nothing
    setBusy(true); setNotice(null)
    try {
      const result = await deleteCustomerPoster(poster.id)
      setItems((list) => list.filter((x) => x.id !== poster.id)) // the record is gone: update the screen immediately
      setDeleteFor(null)
      const message = deletionMessage('The poster', result)
      setNotice({ kind: message.ok ? 'ok' : 'error', text: message.text })
      await load()
    } catch (e) {
      setDeleteFor(null)
      setNotice({ kind: 'error', text: `The poster was not deleted. ${e instanceof Error ? e.message : 'Something went wrong.'}` })
    } finally { setBusy(false) }
  }
  const replace = async (poster: CustomerPoster, f: File) => {
    try { validate(f) } catch (e) { setNotice({ kind: 'error', text: e instanceof Error ? e.message : 'Invalid file.' }); return }
    await run(() => replaceCustomerPoster(poster.id, poster.image_path, f), 'Poster image replaced.')
  }
  const publish = async (p: CustomerPoster) => {
    if (!p.is_published && published >= 10) { setNotice({ kind: 'error', text: 'Maximum of 10 published posters. Unpublish another poster first.' }); return }
    await run(() => updateCustomerPoster(p.id, { is_published: !p.is_published }), p.is_published ? 'Poster unpublished.' : 'Poster published.')
  }
  const reorder = async (p: CustomerPoster, delta: number) => {
    const sorted = [...items].sort((a,b) => a.display_order-b.display_order)
    const i = sorted.findIndex((x) => x.id === p.id), j = i + delta
    if (j < 0 || j >= sorted.length) return
    const next = sorted[j]
    await run(async () => {
      await updateCustomerPoster(p.id, { display_order: next.display_order })
      await updateCustomerPoster(next.id, { display_order: p.display_order })
    }, 'Poster order updated.')
  }

  return <AdminLayout>
    <div className="afa-poster-admin">
      <div className="afa-poster-admin-head"><div><h2>Happy Customers</h2><p>Manage the original customer poster artwork shown on the homepage.</p></div><div className="afa-admin-head-actions"><button className="afa-admin-secondary" onClick={() => setShowOrbitPreview(true)}><Play size={16}/> Preview orbit</button><button className="afa-admin-secondary" onClick={() => void load()} disabled={busy}><RefreshCw size={16}/> Refresh</button></div></div>
      <div className="afa-poster-count"><strong>{published} / 10</strong><span>published posters</span><span> · {items.length} total</span></div>
      {notice && <p className={`afa-admin-notice ${notice.kind}`} role="status">{notice.text}</p>}
      {error && <p className="afa-admin-notice error" role="alert">{error}</p>}
      <section className="afa-poster-upload">
        <div className="afa-upload-icon"><ImagePlus size={24}/></div><div className="afa-upload-copy"><strong>Upload customer poster</strong><span>JPG, PNG, WebP or AVIF · Maximum 12 MB · Uploaded posters start as drafts. Add the customer's real name, review and rating below.</span></div>
        <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        {file && <span className="afa-file-name">{file.name}</span>}
        <DetailsFields value={newDetails} onChange={setNewDetails} idPrefix="afa-new" />
        <button className="afa-admin-primary" onClick={() => void add()} disabled={!file || busy}><Upload size={16}/> Upload poster</button>
      </section>
      {loading ? <p className="adm-loading">Loading posters…</p> : error && !items.length ? null : !items.length ? <div className="afa-poster-empty"><ImagePlus size={30}/><strong>No customer posters yet</strong><span>Upload the complete poster artwork provided by your customers.</span></div> : <>
        <div className="afa-poster-list-head"><strong>Poster library</strong><span>Use arrows to change orbit order.</span></div>
        <div className="afa-poster-grid">{items.map((p) => <article className="afa-poster-item" key={p.id}>
          <button className="afa-poster-preview" onClick={() => setPreview(p)} aria-label="Preview poster"><img src={p.image_url} alt="Uploaded customer poster" /></button>
          <div className="afa-poster-meta"><span className={p.is_published ? 'published' : 'draft'}>{p.is_published ? 'Published' : 'Draft'}</span><small>Order {p.display_order}</small></div>
          {(p.customer_name || p.review_text || p.rating) && <div className="afa-poster-review"><strong>{p.customer_name || 'No name'}</strong>{p.rating ? <span aria-label={`${p.rating} out of 5 stars`}>{'★'.repeat(p.rating)}{'☆'.repeat(5 - p.rating)}</span> : null}{p.review_text && <p>{p.review_text}</p>}</div>}
          <div className="afa-poster-actions">
            <button title="Move earlier" onClick={() => void reorder(p,-1)} disabled={busy}><ArrowUp size={16}/></button>
            <button title="Move later" onClick={() => void reorder(p,1)} disabled={busy}><ArrowDown size={16}/></button>
            <button title="Edit customer details" onClick={() => openEdit(p)} disabled={busy}><Pencil size={16}/></button>
            <button title="Preview" onClick={() => setPreview(p)}><Eye size={16}/></button>
            <label title="Replace image" className="afa-icon-label"><Replace size={16}/><input type="file" accept="image/jpeg,image/png,image/webp,image/avif" onChange={(e) => { const f=e.target.files?.[0]; if(f) void replace(p,f); e.currentTarget.value='' }} /></label>
            <button title={p.is_published ? 'Unpublish' : 'Publish'} onClick={() => void publish(p)} disabled={busy}>{p.is_published ? <EyeOff size={16}/> : <Eye size={16}/>}</button>
            <button title="Delete poster" className="danger" disabled={busy} onClick={() => setDeleteFor(p)}><Trash2 size={16}/></button>
          </div>
        </article>)}</div>
      </>}
      {deleteFor && <ConfirmDialog title="Delete customer poster" confirmLabel="Delete poster" danger busy={busy} onConfirm={() => void confirmDeletePoster()} onCancel={() => setDeleteFor(null)}>
        <p>Permanently delete the customer poster{deleteFor.customer_name ? <> from <b>{deleteFor.customer_name}</b></> : ''}? This cannot be undone.</p>
        <p>It is removed from the homepage and the database (including the customer name, review and rating), and its image file is deleted from Supabase Storage unless another record still uses it.</p>
      </ConfirmDialog>}
      {preview && <div className="afa-poster-modal" role="dialog" aria-modal="true" aria-label="Poster preview" onClick={() => setPreview(null)}><button onClick={() => setPreview(null)}>Close</button><img src={preview.image_url} alt="Full customer poster preview" onClick={(e) => e.stopPropagation()}/></div>}
      {editing && <div className="afa-poster-modal" role="dialog" aria-modal="true" aria-label="Edit customer details" onClick={() => !busy && setEditing(null)}>
        <form className="afa-poster-edit" onClick={(e) => e.stopPropagation()} onSubmit={(e) => { e.preventDefault(); void saveEdit() }}>
          <h3>Edit customer details</h3>
          <img src={editing.image_url} alt="Customer poster being edited" />
          <DetailsFields value={editDetails} onChange={setEditDetails} idPrefix="afa-edit" />
          <div className="afa-poster-edit-actions">
            <button type="button" className="afa-admin-secondary" onClick={() => setEditing(null)} disabled={busy}>Cancel</button>
            <button type="submit" className="afa-admin-primary" disabled={busy}>{busy ? 'Saving…' : 'Save details'}</button>
          </div>
        </form>
      </div>}
      {showOrbitPreview && <div className="afa-orbit-admin-preview"><button onClick={() => setShowOrbitPreview(false)}>Close preview</button><HappyCustomers /></div>}
    </div>
  </AdminLayout>
}

export default function HomepageManagement() { return <AdminGate><Manager /></AdminGate> }
