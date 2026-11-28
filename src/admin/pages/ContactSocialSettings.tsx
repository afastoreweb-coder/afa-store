import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AlertTriangle, ChevronRight, ExternalLink, Home, Link2, Mail, MapPin, MessageCircle, Monitor, Phone, RefreshCw, Save, Share2, X, Clock, CalendarDays } from 'lucide-react'
import AdminLayout from '../components/AdminLayout'
import AdminGate from '../components/AdminGate'
import ConfirmDialog from '../components/products/ConfirmDialog'
import { useUnsavedGuard } from '../lib/useUnsavedGuard'
import { MESSAGE_MAX, digitsOf, formFromRow, saveContactSettings, validateContactForm } from '../services/contactSettingsService'
import type { ContactErrors, ContactForm, ForeignNumbers } from '../services/contactSettingsService'
import { SOCIAL_KEYS, SOCIAL_LABEL, fetchStoreContact, mapsOpenUrl, whatsappLink } from '../../data/storeContact'
import type { ContactRow, SocialKey } from '../../data/storeContact'
import '../admin.css'
import './contact-social.css'

type Notice = { kind: 'ok' | 'error'; text: string } | null

function Switch({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return <button type="button" role="switch" aria-checked={checked} aria-label={label} className={`cs-switch${checked ? ' is-on' : ''}`} onClick={() => onChange(!checked)} disabled={disabled}><i /></button>
}

/** Brand marks are drawn inline so the page does not depend on any icon-library version. */
function BrandIcon({ k }: { k: SocialKey }) {
  const common = { width: 32, height: 32, viewBox: '0 0 32 32', 'aria-hidden': true } as const
  if (k === 'facebook') return <svg {...common}><circle cx="16" cy="16" r="16" fill="#1877f2" /><path fill="#fff" d="M17.6 26v-8.6h2.9l.5-3.4h-3.4v-2.2c0-1 .4-1.7 1.8-1.7h1.8V7.1c-.3 0-1.4-.1-2.600-.1-2.600 0-4.300 1.600-4.300 4.400V14H11.300v3.400h2.900V26h3.400z" /></svg>
  if (k === 'instagram') return <svg {...common}><defs><linearGradient id="cs-ig" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stopColor="#feda75" /><stop offset=".35" stopColor="#fa7e1e" /><stop offset=".65" stopColor="#d62976" /><stop offset="1" stopColor="#4f5bd5" /></linearGradient></defs><rect width="32" height="32" rx="9" fill="url(#cs-ig)" /><rect x="8" y="8" width="16" height="16" rx="5" fill="none" stroke="#fff" strokeWidth="2" /><circle cx="16" cy="16" r="3.800" fill="none" stroke="#fff" strokeWidth="2" /><circle cx="21" cy="11" r="1.200" fill="#fff" /></svg>
  if (k === 'tiktok') return <svg {...common}><circle cx="16" cy="16" r="16" fill="#0b0b0b" stroke="#2c2c2c" /><path fill="#fff" d="M19.800 8c.3 1.900 1.400 3.100 3.300 3.300v2.700c-1.200 0-2.300-.4-3.300-1v5.600c0 2.900-2.300 5-5 5-2.800 0-5-2.200-5-4.900 0-2.900 2.500-5.200 5.600-4.800v2.800c-1.500-.4-2.800.7-2.800 2 0 1.100.9 2 2 2 1.200 0 2.100-.8 2.100-2.200V8h3.100z" /></svg>
  return <svg {...common}><rect y="6" width="32" height="20" rx="6" fill="#ff0000" /><path fill="#fff" d="M13.500 12v8l7-4-7-4z" /></svg>
}

function SlPhone({ id, label, required, value, onChange, onBlur, error, note, placeholder, disabled }: { id: string; label: string; required?: boolean; value: string; onChange: (v: string) => void; onBlur: () => void; error?: string; note?: string; placeholder?: string; disabled?: boolean }) {
  return (
    <div className={`cs-field${error ? ' has-error' : ''}`}>
      <label htmlFor={id}>{label}{required && <span className="cs-req" aria-hidden="true"> *</span>}</label>
      <div className="cs-phone">
        <span className="cs-prefix" title="Sri Lanka" aria-label="Country code plus 94, Sri Lanka"><b>LK</b> +94</span>
        <input id={id} type="tel" inputMode="tel" value={value} placeholder={placeholder ?? '77 123 4567'} maxLength={13} disabled={disabled}
          onChange={(e) => onChange(e.target.value.replace(/[^\d ]/g, ''))} onBlur={onBlur} aria-invalid={!!error} aria-describedby={error ? `${id}-err` : undefined} />
      </div>
      {note && <p className="cs-hint">{note}</p>}
      {error && <p id={`${id}-err`} className="cs-error" role="alert"><AlertTriangle size={14} /> {error}</p>}
    </div>
  )
}

function Card({ icon, title, desc, aside, children }: { icon: ReactNode; title: string; desc: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="cs-card" aria-label={title}>
      <header><span className="cs-card-icon">{icon}</span><div><h3>{title}</h3><p>{desc}</p></div>{aside}</header>
      <div className="cs-card-body">{children}</div>
    </section>
  )
}

function Manager() {
  const navigate = useNavigate()
  const [row, setRow] = useState<ContactRow | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [base, setBase] = useState<ContactForm>(() => formFromRow(null).form)
  const [form, setForm] = useState<ContactForm>(() => formFromRow(null).form)
  const [foreign, setForeign] = useState<ForeignNumbers>({})
  const [errors, setErrors] = useState<ContactErrors>({})
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState<Notice>(null)

  const load = useCallback(async () => {
    setLoading(true); setLoadError('')
    try {
      const r = await fetchStoreContact()
      const { form: f, foreign: fo } = formFromRow(r)
      setRow(r); setBase(f); setForm(f); setForeign(fo); setErrors({})
    } catch (e) { setLoadError(e instanceof Error ? e.message : 'Could not load contact settings.') }
    finally { setLoading(false) }
  }, [])
  useEffect(() => { void load() }, [load])

  const dirty = useMemo(() => JSON.stringify(form) !== JSON.stringify(base), [form, base])
  const [leaveTo, setLeaveTo] = useUnsavedGuard(dirty)

  const patch = (p: Partial<ContactForm>, errKey?: keyof ContactErrors) => {
    setForm((f) => ({ ...f, ...p }))
    if (errKey && errors[errKey]) setErrors((x) => ({ ...x, [errKey]: undefined }))
    if (notice?.kind === 'ok') setNotice(null)
  }
  const patchSocial = (k: SocialKey, p: Partial<{ url: string; enabled: boolean }>) => {
    setForm((f) => ({ ...f, social: { ...f.social, [k]: { ...f.social[k], ...p } } }))
    if (errors[k]) setErrors((x) => ({ ...x, [k]: undefined }))
    if (notice?.kind === 'ok') setNotice(null)
  }
  const blur = (k: keyof ContactErrors) => () => setErrors((x) => ({ ...x, [k]: validateContactForm(form, foreign)[k] }))

  const save = async () => {
    if (saving) return
    const found = validateContactForm(form, foreign)
    setErrors(found); setNotice(null)
    const first = Object.keys(found).find((k) => (found as Record<string, string | undefined>)[k])
    if (first) {
      setNotice({ kind: 'error', text: 'Please fix the highlighted fields before saving.' })
      document.getElementById(`cs-${first}`)?.focus()
      return
    }
    setSaving(true)
    try { await saveContactSettings(form, foreign); await load(); setNotice({ kind: 'ok', text: 'Store information and availability saved.' }) }
    catch (e) { setNotice({ kind: 'error', text: e instanceof Error ? e.message : 'Could not save. Nothing was changed.' }) }
    finally { setSaving(false) }
  }
  const discard = () => { setForm(base); setErrors({}); setNotice(null) }

  const testWhatsApp = () => {
    setNotice(null)
    const digits = digitsOf(form.whatsapp_number)
    const url = whatsappLink(digits, form.whatsapp_message)
    if (!url) {
      setErrors((x) => ({ ...x, whatsapp_number: 'Enter a valid 9-digit Sri Lankan WhatsApp number to test the link.' }))
      document.getElementById('cs-whatsapp_number')?.focus()
      return
    }
    window.open(url, '_blank', 'noopener,noreferrer')
  }
  const mapsUrl = mapsOpenUrl(form.google_maps_url, form.store_address)
  const mapsInvalid = !!errors.google_maps_url
  const openMaps = () => {
    if (!mapsUrl) return
    if (form.google_maps_url.trim() && mapsInvalid) return
    window.open(mapsUrl, '_blank', 'noopener,noreferrer')
  }

  return <AdminLayout>
    <div className="cs-admin">
      <nav className="cs-crumbs" aria-label="Breadcrumb"><Link to="/admin" aria-label="Dashboard"><Home size={18} /></Link><ChevronRight size={14} /><span>Store Settings</span><ChevronRight size={14} /><strong>Contacts, Availability &amp; Store Info</strong></nav>
      <div className="cs-head">
        <div className="cs-head-icon"><Share2 size={34} /></div>
        <div><h2>Contacts, Availability &amp; Store Info</h2><p>Manage your store&apos;s contact details, social media links and location information.</p></div>
      </div>

      {notice && <div className={`cs-notice ${notice.kind}`} role={notice.kind === 'error' ? 'alert' : 'status'}><span>{notice.text}</span><button type="button" onClick={() => setNotice(null)} aria-label="Dismiss"><X size={16} /></button></div>}

      {loading ? <div className="cs-state" role="status"><RefreshCw size={20} className="cs-spin" /> Loading store information…</div>
        : loadError ? <div className="cs-state is-error" role="alert"><AlertTriangle size={24} /><strong>Store information could not be loaded</strong><p>{loadError}</p><p className="cs-hint">If this is the first setup, run supabase/migrations/202611170003_store_settings.sql and 202611170004_contact_social_settings.sql.</p><button type="button" className="cs-cancel" onClick={() => void load()}><RefreshCw size={16} /> Retry</button></div>
        : !row ? <div className="cs-state" role="status"><strong>Set up General Information first</strong><p>Contact and social settings are part of your store profile. Save your store name and basic details first, then return here.</p><Link className="cs-save" to="/admin/settings/general">Go to General Information</Link></div>
        : <form noValidate onSubmit={(e) => { e.preventDefault(); void save() }}>
          <div className="cs-grid">
            <div className="cs-col">
              <Card icon={<Clock size={28} />} title="Store Availability" desc="Control whether the store is open or temporarily closed."
                aside={<Switch checked={form.store_open} onChange={(v) => patch({ store_open: v })} label="Store is open" disabled={saving} />}>
                <div className="cs-two">
                  <div className="cs-field"><label htmlFor="cs-open_time">Operating Period (Daily)</label><input id="cs-open_time" className="cs-time" type="time" value={form.open_time} disabled={saving} onChange={e => patch({open_time:e.target.value})} /></div>
                  <div className="cs-field"><label htmlFor="cs-close_time">Available Until</label><input id="cs-close_time" className="cs-time" type="time" value={form.close_time} disabled={saving} onChange={e => patch({close_time:e.target.value})} /></div>
                </div>
                <div className="cs-field"><label>Temporary Closure (Optional)</label><p className="cs-hint">Temporarily close the store for a short period.</p>
                  <div className="cs-presets">{[15,30,60,120].map(m=><button type="button" key={m} className="cs-cancel" disabled={saving} onClick={()=>patch({store_open:false,temporary_closed_until:new Date(Date.now()+m*60000).toISOString()})}>{m===60?'1 hour':m===120?'2 hours':`${m} min`}</button>)}
                  <button type="button" className="cs-cancel" disabled={saving} onClick={()=>patch({store_open:true,temporary_closed_until:''})}>Clear Closure</button></div>
                  {form.temporary_closed_until && <p className="cs-hint">Closed until {new Date(form.temporary_closed_until).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})}</p>}
                </div>
              </Card>
              <Card icon={<CalendarDays size={28} />} title="Business Hours" desc="Set your weekly opening and closing time.">
                <div className="cs-hours">{Object.entries(form.business_hours).map(([day,h])=><div className="cs-hours-row" key={day}>
                  <label><input type="checkbox" checked={h.enabled} disabled={saving} onChange={e=>patch({business_hours:{...form.business_hours,[day]:{...h,enabled:e.target.checked}}})}/>{day}</label>
                  <input aria-label={`${day} opening time`} type="time" value={h.open} disabled={saving||!h.enabled} onChange={e=>patch({business_hours:{...form.business_hours,[day]:{...h,open:e.target.value}}})}/>
                  <input aria-label={`${day} closing time`} type="time" value={h.close} disabled={saving||!h.enabled} onChange={e=>patch({business_hours:{...form.business_hours,[day]:{...h,close:e.target.value}}})}/>
                  <span className={h.enabled?'cs-open':'cs-closed'}>{h.enabled?'Open':'Closed'}</span>
                </div>)}</div>
              </Card>
              <Card icon={<MessageCircle size={28} />} title="WhatsApp Business" desc="Configure your WhatsApp contact for customer enquiries."
                aside={<Switch checked={form.whatsapp_enabled} onChange={(v) => patch({ whatsapp_enabled: v })} label="Enable WhatsApp contact option" disabled={saving} />}>
                <SlPhone id="cs-whatsapp_number" label="WhatsApp Number" required={form.whatsapp_enabled} value={form.whatsapp_number} disabled={saving}
                  onChange={(v) => patch({ whatsapp_number: v }, 'whatsapp_number')} onBlur={blur('whatsapp_number')} error={errors.whatsapp_number}
                  note={foreign.whatsapp_number ? `The saved number (${foreign.whatsapp_number}) is not a Sri Lankan number. It is kept until you enter a +94 number.` : undefined} />
                <div className={`cs-field${errors.whatsapp_message ? ' has-error' : ''}`}>
                  <label htmlFor="cs-whatsapp_message">Default Enquiry Message</label>
                  <textarea id="cs-whatsapp_message" rows={3} value={form.whatsapp_message} maxLength={MESSAGE_MAX} disabled={saving} placeholder="The message customers start with when they open WhatsApp"
                    onChange={(e) => patch({ whatsapp_message: e.target.value }, 'whatsapp_message')} aria-invalid={!!errors.whatsapp_message} />
                  <span className="cs-count">{form.whatsapp_message.length} / {MESSAGE_MAX}</span>
                  {errors.whatsapp_message && <p className="cs-error" role="alert"><AlertTriangle size={14} /> {errors.whatsapp_message}</p>}
                </div>
                <div><button type="button" className="cs-cancel cs-test" onClick={testWhatsApp}><ExternalLink size={17} /> Test WhatsApp Link</button></div>
              </Card>

              <Card icon={<Phone size={28} />} title="Contact Details" desc="Your main contact information for customers.">
                <div className="cs-two">
                  <SlPhone id="cs-contact_phone" label="Primary Phone Number" required value={form.contact_phone} disabled={saving}
                    onChange={(v) => patch({ contact_phone: v }, 'contact_phone')} onBlur={blur('contact_phone')} error={errors.contact_phone}
                    note={foreign.contact_phone ? `Saved number (${foreign.contact_phone}) is not Sri Lankan. It is kept until you enter a +94 number.` : undefined} />
                  <SlPhone id="cs-alt_phone" label="Alternative Phone Number" value={form.alt_phone} placeholder="71 234 5678" disabled={saving}
                    onChange={(v) => patch({ alt_phone: v }, 'alt_phone')} onBlur={blur('alt_phone')} error={errors.alt_phone}
                    note={foreign.alt_phone ? `Saved number (${foreign.alt_phone}) is not Sri Lankan. It is kept until you enter a +94 number.` : undefined} />
                </div>
                <div className={`cs-field${errors.business_email ? ' has-error' : ''}`}>
                  <label htmlFor="cs-business_email">Business Email<span className="cs-req" aria-hidden="true"> *</span></label>
                  <div className="cs-input"><Mail size={18} /><input id="cs-business_email" type="email" value={form.business_email} disabled={saving} placeholder="name@yourstore.com" autoComplete="email"
                    onChange={(e) => patch({ business_email: e.target.value }, 'business_email')} onBlur={blur('business_email')} aria-invalid={!!errors.business_email} /></div>
                  {errors.business_email && <p className="cs-error" role="alert"><AlertTriangle size={14} /> {errors.business_email}</p>}
                </div>
              </Card>
            </div>

            <div className="cs-col">
              <Card icon={<Share2 size={28} />} title="Social Media Links" desc="Add your official social media profiles to display on your website.">
                <div className="cs-social">
                  {SOCIAL_KEYS.map((k) => (
                    <div key={k} className={`cs-social-row${errors[k] ? ' has-error' : ''}`}>
                      <span className="cs-brand"><BrandIcon k={k} /><b>{SOCIAL_LABEL[k]}</b></span>
                      <div className="cs-input"><Link2 size={17} />
                        <input id={`cs-${k}`} type="url" inputMode="url" value={form.social[k].url} disabled={saving} placeholder={`${SOCIAL_LABEL[k]} profile link`} aria-label={`${SOCIAL_LABEL[k]} URL`} aria-invalid={!!errors[k]}
                          onChange={(e) => patchSocial(k, { url: e.target.value })} onBlur={blur(k)} /></div>
                      <Switch checked={form.social[k].enabled} onChange={(v) => patchSocial(k, { enabled: v })} label={`Show ${SOCIAL_LABEL[k]} on the website`} disabled={saving} />
                      {errors[k] && <p className="cs-error cs-social-err" role="alert"><AlertTriangle size={14} /> {errors[k]}</p>}
                    </div>
                  ))}
                </div>
                <p className="cs-hint">Only enabled links with a valid address appear on the website.</p>
              </Card>

              <Card icon={<MapPin size={28} />} title="Store Location" desc="Manage your store address and Google Maps location.">
                <div className={`cs-field${errors.store_address ? ' has-error' : ''}`}>
                  <label htmlFor="cs-store_address">Store Address</label>
                  <div className="cs-input"><MapPin size={18} /><input id="cs-store_address" value={form.store_address} maxLength={300} disabled={saving} placeholder="Street, city, country"
                    onChange={(e) => patch({ store_address: e.target.value }, 'store_address')} onBlur={blur('store_address')} /></div>
                  {errors.store_address && <p className="cs-error" role="alert"><AlertTriangle size={14} /> {errors.store_address}</p>}
                </div>
                <div className={`cs-field${errors.google_maps_url ? ' has-error' : ''}`}>
                  <label htmlFor="cs-google_maps_url">Google Maps Link</label>
                  <div className="cs-maps">
                    <div className="cs-input"><Link2 size={17} /><input id="cs-google_maps_url" type="url" inputMode="url" value={form.google_maps_url} disabled={saving} placeholder="https://maps.app.goo.gl/…"
                      onChange={(e) => patch({ google_maps_url: e.target.value }, 'google_maps_url')} onBlur={blur('google_maps_url')} aria-invalid={!!errors.google_maps_url} /></div>
                    <button type="button" className="cs-cancel" onClick={openMaps} disabled={!mapsUrl || mapsInvalid} title={mapsUrl ? undefined : 'Add a Google Maps link or an address first'}><MapPin size={17} /> Open in Maps</button>
                  </div>
                  {errors.google_maps_url && <p className="cs-error" role="alert"><AlertTriangle size={14} /> {errors.google_maps_url}</p>}
                </div>
              </Card>

              <Card icon={<Monitor size={28} />} title="Display Settings" desc="Control what contact and social media information is shown on the website.">
                <div className="cs-display">\n                  <label><Switch checked={form.show_business_hours} onChange={(v) => patch({ show_business_hours: v })} label="Show business hours" disabled={saving} /><span>Show business hours</span></label>
                  <label><Switch checked={form.show_contact_info} onChange={(v) => patch({ show_contact_info: v })} label="Show contact information on website" disabled={saving} /><span>Show contact information on website</span></label>
                  <label><Switch checked={form.show_social_icons} onChange={(v) => patch({ show_social_icons: v })} label="Show social media icons in the footer" disabled={saving} /><span>Show social media icons in the footer</span></label>
                  <label><Switch checked={form.show_store_location} onChange={(v) => patch({ show_store_location: v })} label="Show store location" disabled={saving} /><span>Show store location (address / Google Maps)</span></label>
                </div>
              </Card>
            </div>
          </div>

          <div className="cs-actions">
            {dirty && !saving && <span className="cs-dirty">Unsaved changes</span>}
            <button type="button" className="cs-cancel" onClick={discard} disabled={!dirty || saving}>Discard Changes</button>
            <button type="submit" className="cs-save" disabled={!dirty || saving}><Save size={18} /> {saving ? 'Saving…' : 'Save Changes'}</button>
          </div>
        </form>}

      {leaveTo && <ConfirmDialog title="Leave without saving?" confirmLabel="Leave page" danger onConfirm={() => { const to = leaveTo; setLeaveTo(null); navigate(to) }} onCancel={() => setLeaveTo(null)}>
        <p>You have unsaved changes to the store information and availability. If you leave now they will be lost.</p>
      </ConfirmDialog>}
    </div>
  </AdminLayout>
}

export default function ContactSocialSettings() { return <AdminGate><Manager /></AdminGate> }
