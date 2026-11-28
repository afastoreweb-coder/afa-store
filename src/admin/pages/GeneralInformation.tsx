import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ChangeEvent, ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AlertTriangle, Bell, ChevronRight, Home, Mail, MapPin, MessageCircle, Phone, Power, RefreshCw, Save, Settings, ShieldCheck, Store, Trash2, Upload, X } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import AdminLayout from '../components/AdminLayout'
import AdminGate from '../components/AdminGate'
import ConfirmDialog from '../components/products/ConfirmDialog'
import { EMBLEM_96 } from '../../components/Logo'
import { useUnsavedGuard } from '../lib/useUnsavedGuard'
import { LOGO_MAX_BYTES, formFromSettings, saveStoreSettings, validateLogoFile, validateStoreForm } from '../services/storeSettingsService'
import type { LogoCheck, StoreFormErrors, StoreFormValues } from '../services/storeSettingsService'
import { fetchStoreSettings } from '../../data/storeSettings'
import type { StoreSettings } from '../../data/storeSettings'
import '../admin.css'
import './general-information.css'

type Notice = { kind: 'ok' | 'error'; text: string } | null

/** Store Settings section navigation. Currency is fixed to LKR, so there is no currency section. */
const SECTIONS: { label: string; desc: string; icon: LucideIcon; active?: boolean; to?: string }[] = [
  { label: 'General Information', desc: 'Store name, logo and contact information', icon: Store, active: true },
  { label: 'Store Info & Availability', desc: 'Store contact info, social links and availability', icon: Power, to: '/admin/settings/contacts' },
  { label: 'Notifications', desc: 'Enquiry and order notification preferences', icon: Bell, to: '/admin/settings/notifications' },
  { label: 'Security & Account', desc: 'Admin profile, password and access control', icon: ShieldCheck, to: '/admin/settings/security' },
]

function Field({ id, label, required, error, icon, children }: { id: string; label: string; required?: boolean; error?: string; icon: ReactNode; children: ReactNode }) {
  return (
    <div className={`set-field${error ? ' has-error' : ''}`}>
      <label htmlFor={id}>{label}{required && <span className="set-req" aria-hidden="true"> *</span>}</label>
      <div className="set-input">{icon}{children}</div>
      {error && <p id={`${id}-err`} className="set-error" role="alert"><AlertTriangle size={14} /> {error}</p>}
    </div>
  )
}

function Manager() {
  const navigate = useNavigate()
  const [saved, setSaved] = useState<StoreSettings | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [values, setValues] = useState<StoreFormValues>(formFromSettings(null))
  const [errors, setErrors] = useState<StoreFormErrors>({})
  const [logoFile, setLogoFile] = useState<File | null>(null)
  const [logoPreview, setLogoPreview] = useState<string | null>(null)
  const [logoCheck, setLogoCheck] = useState<LogoCheck | null>(null)
  const [logoError, setLogoError] = useState('')
  const [removeLogo, setRemoveLogo] = useState(false)
  const [saving, setSaving] = useState(false)
  const [progress, setProgress] = useState(0)
  const [notice, setNotice] = useState<Notice>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const resetDraft = useCallback((s: StoreSettings | null) => {
    setValues(formFromSettings(s)); setErrors({}); setLogoFile(null); setLogoCheck(null); setLogoError(''); setRemoveLogo(false)
  }, [])

  const load = useCallback(async () => {
    setLoading(true); setLoadError('')
    try { const s = await fetchStoreSettings(); setSaved(s); resetDraft(s) }
    catch (e) { setLoadError(e instanceof Error ? e.message : 'Could not load store settings.') }
    finally { setLoading(false) }
  }, [resetDraft])
  useEffect(() => { void load() }, [load])

  useEffect(() => {
    if (!logoFile) { setLogoPreview(null); return }
    const u = URL.createObjectURL(logoFile)
    setLogoPreview(u)
    return () => URL.revokeObjectURL(u)
  }, [logoFile])

  const base = useMemo(() => formFromSettings(saved), [saved])
  const dirty = useMemo(() => !!logoFile || removeLogo || (Object.keys(base) as (keyof StoreFormValues)[]).some((k) => values[k].trim() !== base[k].trim()), [base, values, logoFile, removeLogo])

  const [leaveTo, setLeaveTo] = useUnsavedGuard(dirty)

  const set = (k: keyof StoreFormValues) => (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setValues((v) => ({ ...v, [k]: e.target.value }))
    if (errors[k]) setErrors((x) => ({ ...x, [k]: undefined }))
    if (notice?.kind === 'ok') setNotice(null)
  }
  const blur = (k: keyof StoreFormValues) => () => { const m = validateStoreForm(values)[k]; setErrors((x) => ({ ...x, [k]: m })) }

  const pickLogo = async (f: File | undefined) => {
    if (!f) return
    setLogoError(''); setNotice(null)
    try { const c = await validateLogoFile(f); setLogoCheck(c); setLogoFile(f); setRemoveLogo(false) }
    catch (e) { setLogoError(e instanceof Error ? e.message : 'This file cannot be used.') }
  }
  const removeCurrent = () => {
    setLogoError(''); setNotice(null)
    if (logoFile) { setLogoFile(null); setLogoCheck(null) } else setRemoveLogo(true)
  }

  const hasCustomLogo = !!logoFile || (!!saved?.logo_url && !removeLogo)
  const logoSrc = logoPreview ?? (removeLogo ? null : saved?.logo_url ?? null) ?? EMBLEM_96
  const usingDefault = !hasCustomLogo

  const save = async () => {
    if (saving) return
    const found = validateStoreForm(values)
    setErrors(found); setNotice(null)
    if (Object.values(found).some(Boolean)) {
      setNotice({ kind: 'error', text: 'Please fix the highlighted fields before saving.' })
      const first = (['store_name', 'business_email', 'contact_phone', 'whatsapp_number', 'store_address'] as const).find((k) => found[k])
      if (first) document.getElementById(`set-${first}`)?.focus()
      return
    }
    setSaving(true); setProgress(0)
    try {
      await saveStoreSettings({ values, logoFile, removeLogo, currentLogoPath: saved?.logo_path ?? null }, setProgress)
      await load() // refresh from the saved source
      setNotice({ kind: 'ok', text: 'Store information saved.' })
    } catch (e) { setNotice({ kind: 'error', text: e instanceof Error ? e.message : 'Could not save store settings. Nothing was changed.' }) }
    finally { setSaving(false) }
  }

  const discard = () => { resetDraft(saved); setNotice(null) }

  return <AdminLayout>
    <div className="set-admin">
      <nav className="set-crumbs" aria-label="Breadcrumb"><Link to="/admin" aria-label="Dashboard"><Home size={18} /></Link><ChevronRight size={14} /><span>Store Settings</span><ChevronRight size={14} /><strong>General Information</strong></nav>
      <div className="set-head">
        <div className="set-head-icon"><Settings size={30} /></div>
        <div><h2>Store Settings</h2><p>Configure your store information, operations and preferences.</p></div>
      </div>

      <div className="set-grid">
        <nav className="set-nav" aria-label="Store settings sections">
          {SECTIONS.map(({ label, desc, icon: Icon, active, to }) => {
            const inner = <><span className="set-nav-icon"><Icon size={26} /></span><span className="set-nav-text"><strong>{label}</strong><small>{desc}</small></span><ChevronRight size={20} /></>
            if (active) return <Link key={label} to="/admin/settings/general" className="set-nav-item is-active" aria-current="page">{inner}</Link>
            if (to) return <Link key={label} to={to} className="set-nav-item">{inner}</Link>
            return <div key={label} className="set-nav-item is-soon" aria-disabled="true" title="Coming soon">{inner}</div>
          })}
        </nav>

        <section className="set-card" aria-label="General information">
          <header>
            <span className="set-nav-icon"><Store size={26} /></span>
            <div><h3>General Information</h3><p>Manage your store&apos;s basic information, branding and business contact details.</p></div>
          </header>

          {loading ? <div className="set-state" role="status"><RefreshCw size={20} className="set-spin" /> Loading store settings…</div>
            : loadError ? <div className="set-state is-error" role="alert"><AlertTriangle size={24} /><strong>Store settings could not be loaded</strong><p>{loadError}</p><p className="set-hint">If the store_settings table does not exist yet, run supabase/migrations/202611170003_store_settings.sql.</p><button type="button" className="set-cancel" onClick={() => void load()}><RefreshCw size={16} /> Retry</button></div>
            : <form noValidate onSubmit={(e) => { e.preventDefault(); void save() }}>
              <div className="set-body">
                {!saved && <p className="set-banner">No store information has been saved yet. Fill in the form below to set up your store for the first time.</p>}
                {notice && <div className={`set-notice ${notice.kind}`} role={notice.kind === 'error' ? 'alert' : 'status'}><span>{notice.text}</span><button type="button" onClick={() => setNotice(null)} aria-label="Dismiss"><X size={16} /></button></div>}

                <div className="set-logo-row">
                  <span className="set-logo-label">Store Logo</span>
                  <div className="set-logo-box"><img src={logoSrc} alt="Store logo" draggable={false} /></div>
                  <div className="set-logo-side">
                    <div className="set-logo-btns">
                      <input ref={fileRef} type="file" hidden accept="image/png,image/jpeg,image/webp" disabled={saving} onChange={(e) => { void pickLogo(e.target.files?.[0]); e.currentTarget.value = '' }} />
                      <button type="button" className="set-upload" onClick={() => fileRef.current?.click()} disabled={saving}><Upload size={18} /> Upload New Logo</button>
                      <button type="button" className="set-remove" onClick={removeCurrent} disabled={saving || !hasCustomLogo}><Trash2 size={18} /> Remove</button>
                    </div>
                    <p className="set-hint">Recommended: 512 × 512 (PNG, JPG or WebP)<br />Max size: {LOGO_MAX_BYTES / 1048576} MB</p>
                    {usingDefault && <p className="set-hint">{removeLogo ? 'The logo will be removed when you save. The default AFA emblem is shown.' : 'Showing the default AFA emblem. No custom logo is saved.'}</p>}
                    {logoFile && <p className="set-hint">New logo selected: {logoFile.name} ({logoCheck?.width}×{logoCheck?.height}px). It uploads when you click Save Changes.{logoCheck && !logoCheck.square ? ' This image is not square and may look off-centre.' : ''}</p>}
                    {logoError && <p className="set-error" role="alert"><AlertTriangle size={14} /> {logoError}</p>}
                  </div>
                </div>

                <div className="set-fields">
                  <Field id="set-store_name" label="Store Name" required error={errors.store_name} icon={<Store size={18} />}>
                    <input id="set-store_name" value={values.store_name} onChange={set('store_name')} onBlur={blur('store_name')} placeholder="Your store name" maxLength={80} autoComplete="organization" aria-invalid={!!errors.store_name} aria-describedby={errors.store_name ? 'set-store_name-err' : undefined} disabled={saving} />
                  </Field>
                  <Field id="set-business_email" label="Business Email" required error={errors.business_email} icon={<Mail size={18} />}>
                    <input id="set-business_email" type="email" value={values.business_email} onChange={set('business_email')} onBlur={blur('business_email')} placeholder="name@yourstore.com" autoComplete="email" aria-invalid={!!errors.business_email} aria-describedby={errors.business_email ? 'set-business_email-err' : undefined} disabled={saving} />
                  </Field>
                  <Field id="set-contact_phone" label="Contact Phone" required error={errors.contact_phone} icon={<Phone size={18} />}>
                    <input id="set-contact_phone" type="tel" value={values.contact_phone} onChange={set('contact_phone')} onBlur={blur('contact_phone')} placeholder="+94 7X XXX XXXX" autoComplete="tel" aria-invalid={!!errors.contact_phone} aria-describedby={errors.contact_phone ? 'set-contact_phone-err' : undefined} disabled={saving} />
                  </Field>
                  <Field id="set-whatsapp_number" label="WhatsApp Number" error={errors.whatsapp_number} icon={<MessageCircle size={18} />}>
                    <input id="set-whatsapp_number" type="tel" value={values.whatsapp_number} onChange={set('whatsapp_number')} onBlur={blur('whatsapp_number')} placeholder="+94 7X XXX XXXX (optional)" aria-invalid={!!errors.whatsapp_number} aria-describedby={errors.whatsapp_number ? 'set-whatsapp_number-err' : undefined} disabled={saving} />
                  </Field>
                  <div className="set-wide">
                    <Field id="set-store_address" label="Store Address" error={errors.store_address} icon={<MapPin size={18} />}>
                      <textarea id="set-store_address" rows={3} value={values.store_address} onChange={set('store_address')} onBlur={blur('store_address')} placeholder="Street, city, country (optional)" maxLength={300} aria-invalid={!!errors.store_address} aria-describedby={errors.store_address ? 'set-store_address-err' : undefined} disabled={saving} />
                    </Field>
                  </div>
                </div>

                {saving && <div className="set-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={logoFile ? progress : undefined}><i style={{ width: logoFile ? `${progress}%` : '100%' }} /><span>{logoFile && progress < 100 ? `Uploading logo ${progress}%` : 'Saving…'}</span></div>}
              </div>

              <footer className="set-actions">
                {dirty && !saving && <span className="set-dirty">Unsaved changes</span>}
                <button type="button" className="set-cancel" onClick={discard} disabled={!dirty || saving}>Discard Changes</button>
                <button type="submit" className="set-save" disabled={!dirty || saving}><Save size={18} /> {saving ? 'Saving…' : 'Save Changes'}</button>
              </footer>
            </form>}
        </section>
      </div>

      {leaveTo && <ConfirmDialog title="Leave without saving?" confirmLabel="Leave page" danger onConfirm={() => { const to = leaveTo; setLeaveTo(null); navigate(to) }} onCancel={() => setLeaveTo(null)}>
        <p>You have unsaved changes to the store information. If you leave now they will be lost.</p>
      </ConfirmDialog>}
    </div>
  </AdminLayout>
}

export default function GeneralInformation() { return <AdminGate><Manager /></AdminGate> }
