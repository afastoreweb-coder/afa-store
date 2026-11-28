import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import type { ReactNode } from 'react'
import {
  Bell, Boxes, Check, CheckCircle2, ChevronRight, Clock3,
  Mail, MessageCircle, MessageSquare, Package, RefreshCw, Send,
  TrendingUp, Users, X, MoreVertical, Trash2, CheckCheck, AlertTriangle
} from 'lucide-react'
import AdminLayout from '../components/AdminLayout'
import AdminGate from '../components/AdminGate'
import { requireSupabase } from '../../lib/supabase'
import '../admin.css'
import './notifications.css'

type Category = 'customer' | 'inventory' | 'sales'
type EventPref = { event_type: string; is_enabled: boolean }
type Notice = { id: string; category: Category; event_type: string; title: string; description: string; related_record_id: string | null; is_read: boolean; created_at: string }
type Channels = { dashboard_enabled: boolean; email_enabled: boolean; email_address: string; whatsapp_enabled: boolean }
const EVENTS: { group: Category; title: string; desc: string; items: { key: string; label: string }[] }[] = [
  { group: 'customer', title: 'Customer Notifications', desc: 'Enquiries and customer messages from the website.', items: [
    { key: 'new_website_enquiry', label: 'New website enquiry received' }, { key: 'new_contact_submission', label: 'New contact form submission' },
    { key: 'enquiry_updated', label: 'Customer enquiry updated (e.g., replied / in progress)' }, { key: 'enquiry_resolved', label: 'Enquiry marked as resolved' },
  ]},
  { group: 'inventory', title: 'Inventory Notifications', desc: 'Stock alerts and inventory changes.', items: [
    { key: 'low_stock', label: 'Low-stock alert (below set quantity)' }, { key: 'out_of_stock', label: 'Out-of-stock alert' },
    { key: 'new_stock_added', label: 'New stock added' }, { key: 'stock_adjusted', label: 'Stock quantity updated / adjusted' },
  ]},
  { group: 'sales', title: 'Sales Notifications', desc: 'Shop sales records and summaries.', items: [
    { key: 'shop_sale_recorded', label: 'New shop sale recorded' }, { key: 'sale_cancelled_corrected', label: 'Sale cancelled or corrected' },
    { key: 'daily_sales_summary', label: 'Daily sales summary (at end of day)' }, { key: 'monthly_sales_summary', label: 'Monthly sales summary (at month end)' },
  ]},
]
/** Supabase errors are plain objects (not Error instances), so read message/code explicitly. */
function friendlyError(e: unknown, fallback: string): string {
  const err = (e ?? {}) as { code?: string; message?: string }
  const msg = err.message ?? ''
  const missingTable = err.code === 'PGRST205' || err.code === '42P01' || /schema cache|does not exist/i.test(msg)
  if (missingTable) {
    return `${msg || 'A notification table is missing.'} The notification tables are not available in the connected Supabase project. Apply supabase/migrations/202611180002_notifications.sql and then 202611200003_notification_integrations.sql in the Supabase SQL editor, and run: notify pgrst, 'reload schema';`
  }
  return msg || fallback
}
const DEFAULT_CHANNELS: Channels = { dashboard_enabled: true, email_enabled: false, email_address: '', whatsapp_enabled: false }
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const fmt = (v: string) => new Intl.DateTimeFormat('en-LK', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(v))
const iconFor = (category: Category) => category === 'customer' ? MessageSquare : category === 'inventory' ? Package : TrendingUp

function Switch({ checked, onChange, label, disabled = false }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return <button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled} className={`nt-switch${checked ? ' on' : ''}`} onClick={() => onChange(!checked)}><span /></button>
}
function Group({ title, desc, children, icon: Icon }: { title: string; desc: string; children: ReactNode; icon: typeof Users }) {
  return <section className="nt-card nt-pref-card"><div className="nt-card-title"><span className="nt-icon"><Icon size={25}/></span><div><h3>{title}</h3><p>{desc}</p></div></div><div className="nt-pref-list">{children}</div></section>
}

function Manager() {
  const navigate = useNavigate()
  const [prefs, setPrefs] = useState<EventPref[]>([])
  const [channels, setChannels] = useState<Channels>(DEFAULT_CHANNELS)
  const [items, setItems] = useState<Notice[]>([])
  const [lowCount, setLowCount] = useState(0)
  const [outCount, setOutCount] = useState(0)
  const [todayCount, setTodayCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [savingKey, setSavingKey] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [category, setCategory] = useState<'all' | Category>('all')
  const [status, setStatus] = useState<'all' | 'unread' | 'read'>('all')
  const [page, setPage] = useState(0)
  const [menu, setMenu] = useState<string | null>(null)
  const [emailDraft, setEmailDraft] = useState('')
  const pageSize = 8
  const supabase = useMemo(() => requireSupabase(), [])

  const load = useCallback(async () => {
    setError('')
    try {
      const [p, c, n, low, out, today] = await Promise.all([
        supabase.from('notification_preferences').select('event_type,is_enabled'),
        supabase.from('notification_channels').select('dashboard_enabled,email_enabled,email_address,whatsapp_enabled').maybeSingle(),
        supabase.from('notifications').select('id,category,event_type,title,description,related_record_id,is_read,created_at').order('created_at', { ascending: false }).limit(100),
        supabase.from('stock_alerts').select('id', { count: 'exact', head: true }).eq('status', 'active').eq('condition', 'low_stock'),
        supabase.from('stock_alerts').select('id', { count: 'exact', head: true }).eq('status', 'active').eq('condition', 'out_of_stock'),
        supabase.from('notifications').select('id', { count: 'exact', head: true }).eq('category', 'customer').eq('is_read', false).gte('created_at', new Date(new Date().setHours(0,0,0,0)).toISOString()),
      ])
      for (const r of [p,c,n,low,out,today]) if (r.error) throw r.error
      setPrefs((p.data ?? []) as EventPref[])
      const ch = c.data ? { ...DEFAULT_CHANNELS, ...c.data } as Channels : DEFAULT_CHANNELS
      setChannels(ch); setEmailDraft(ch.email_address ?? '')
      setItems((n.data ?? []) as Notice[])
      setLowCount(low.count ?? 0); setOutCount(out.count ?? 0); setTodayCount(today.count ?? 0)
    } catch (e) { setError(friendlyError(e, 'Could not load notification settings.')); }
    finally { setLoading(false) }
  }, [supabase])
  useEffect(() => { void load() }, [load])
  useEffect(() => {
    const channel = supabase.channel('afa-notifications-live').on('postgres_changes', { event: '*', schema: 'public', table: 'notifications' }, () => { void load() }).subscribe()
    return () => { void supabase.removeChannel(channel) }
  }, [supabase, load])

  const prefEnabled = (key: string) => prefs.find(p => p.event_type === key)?.is_enabled ?? true
  const setPref = async (key: string, enabled: boolean) => {
    setSavingKey(key); setMessage(''); setError('')
    const { data: auth } = await supabase.auth.getUser()
    const { error: e } = await supabase.from('notification_preferences').upsert({ admin_user_id: auth.user?.id, event_type: key, is_enabled: enabled }, { onConflict: 'admin_user_id,event_type' })
    if (e) setError(friendlyError(e, 'Could not save the preference.')); else { setPrefs(old => [...old.filter(p => p.event_type !== key), { event_type: key, is_enabled: enabled }]); setMessage('Preference saved.') }
    setSavingKey('')
  }
  const saveChannels = async () => {
    if (channels.email_enabled && (!emailDraft.trim() || !EMAIL.test(emailDraft.trim()))) { setError('Enter a valid recipient email address.'); return }
    setSavingKey('channels'); setError(''); setMessage('')
    const { data: auth } = await supabase.auth.getUser()
    const { error: e } = await supabase.from('notification_channels').upsert({ admin_user_id: auth.user?.id, ...channels, email_address: emailDraft.trim() }, { onConflict: 'admin_user_id' })
    if (e) setError(friendlyError(e, 'Could not save the channels.')); else { setChannels(v => ({ ...v, email_address: emailDraft.trim() })); setMessage('Notification channels saved.') }
    setSavingKey('')
  }
  const markRead = async (id: string, read = true) => {
    const { error: e } = await supabase.from('notifications').update({ is_read: read }).eq('id', id)
    if (e) setError(e.message); else { setItems(old => old.map(n => n.id === id ? { ...n, is_read: read } : n)); setMenu(null) }
  }
  /** Updates the real enquiry (contact_messages); the database trigger then creates the "updated" / "resolved" notification. */
  const setEnquiryStatus = async (n: Notice, next: 'in_progress' | 'resolved') => {
    setMenu(null); setError(''); setMessage('')
    if (!n.related_record_id) return
    const { data, error: e } = await supabase.from('contact_messages').update({ status: next }).eq('id', n.related_record_id).select('id')
    if (e) { setError(friendlyError(e, 'Could not update the enquiry.')); return }
    if (!data || data.length !== 1) { setError('The enquiry could not be updated. It may have been removed, or this account may not have permission.'); return }
    setMessage(next === 'resolved' ? 'Enquiry marked as resolved.' : 'Enquiry marked as in progress.')
    void load()
  }
  const markAll = async () => {
    const { error: e } = await supabase.from('notifications').update({ is_read: true }).eq('is_read', false)
    if (e) setError(e.message); else { setItems(old => old.map(n => ({ ...n, is_read: true }))); setMessage('All notifications marked as read.') }
  }
  const remove = async (id: string) => {
    const { error: e } = await supabase.from('notifications').delete().eq('id', id)
    if (e) setError(e.message); else { setItems(old => old.filter(n => n.id !== id)); setMenu(null) }
  }
  const filtered = items.filter(n => (category === 'all' || n.category === category) && (status === 'all' || (status === 'unread' ? !n.is_read : n.is_read)))
  const visible = filtered.slice(page * pageSize, (page + 1) * pageSize)
  const unread = items.filter(n => !n.is_read).length
  const salesCount = items.filter(n => n.category === 'sales' && !n.is_read).length
  const groups = EVENTS.map(g => ({ ...g, icon: g.group === 'customer' ? Users : g.group === 'inventory' ? Package : TrendingUp }))

  return <AdminLayout><div className="nt-page">
    <nav className="nt-crumb"><Link to="/admin">Dashboard</Link><ChevronRight size={14}/><span>Settings</span><ChevronRight size={14}/><strong>Notifications</strong></nav>
    <div className="nt-heading"><span className="nt-heading-icon"><Bell size={38}/></span><div><h2>Notifications</h2><p>Manage customer, inventory and sales alerts, and control how you receive them.</p></div></div>
    {error && <div className="nt-alert error"><AlertTriangle size={17}/>{error}<button onClick={() => setError('')} aria-label="Dismiss"><X size={16}/></button></div>}
    {message && <div className="nt-alert success"><CheckCircle2 size={17}/>{message}<button onClick={() => setMessage('')} aria-label="Dismiss"><X size={16}/></button></div>}
    {loading ? <div className="nt-loading"><RefreshCw className="nt-spin"/> Loading notification settings…</div> : <>
      <div className="nt-stats">
        <div className="nt-stat"><span className="nt-stat-icon customer"><MessageSquare size={30}/></span><div><b>New Enquiries</b><strong>{items.filter(n => n.category === 'customer' && !n.is_read).length}</strong><small className="positive">+{todayCount} today</small></div></div>
        <div className="nt-stat"><span className="nt-stat-icon inventory"><Boxes size={30}/></span><div><b>Low Stock Alerts</b><strong>{lowCount}</strong><small>Currently active</small></div></div>
        <div className="nt-stat"><span className="nt-stat-icon out"><Package size={30}/></span><div><b>Out of Stock</b><strong>{outCount}</strong><small>Currently active</small></div></div>
        <div className="nt-stat"><span className="nt-stat-icon sales"><TrendingUp size={30}/></span><div><b>Sales Updates</b><strong>{salesCount}</strong><small>Unread notifications</small></div></div>
      </div>
      <div className="nt-layout">
        <div className="nt-left">
          {groups.map(g => <Group key={g.group} title={g.title} desc={g.desc} icon={g.icon as typeof Users}>
            {g.items.map((item, i) => <div className={`nt-pref-row${i === 0 ? ' first' : ''}`} key={item.key}>
              {i === 0 && <span className="nt-row-icon">{g.group === 'customer' ? <Users size={23}/> : g.group === 'inventory' ? <Package size={23}/> : <TrendingUp size={23}/>}</span>}
              <span className="nt-pref-label">{item.label}</span><Switch checked={prefEnabled(item.key)} disabled={savingKey === item.key} onChange={v => void setPref(item.key, v)} label={item.label}/>
            </div>)}
          </Group>)}
        </div>
        <div className="nt-right">
          <section className="nt-card nt-channel-card">
            <div className="nt-card-title"><span className="nt-icon"><Send size={25}/></span><div><h3>Notification Channels</h3><p>Choose how you want to receive notifications.</p></div></div>
            <div className="nt-channel-list">
              <div className="nt-channel-row"><span className="nt-channel-icon"><Bell/></span><div><b>In-dashboard Notifications</b><small>Receive alerts in the admin dashboard (notification bell).</small></div><Switch checked={channels.dashboard_enabled} onChange={v => setChannels(c => ({...c,dashboard_enabled:v}))} label="Enable in-dashboard notifications"/></div>
              <div className="nt-channel-row email"><span className="nt-channel-icon"><Mail/></span><div className="nt-channel-content"><b>Email Notifications</b><small>Email delivery needs a server-side provider (e.g. Resend) and secret configuration.</small><input type="email" value={emailDraft} onChange={e => setEmailDraft(e.target.value)} placeholder="admin@example.com" aria-label="Notification recipient email" /></div><Switch checked={channels.email_enabled} onChange={v => setChannels(c => ({...c,email_enabled:v}))} label="Enable email notifications"/></div>
              <div className="nt-channel-row"><span className="nt-channel-icon whatsapp"><MessageCircle/></span><div><b>WhatsApp Notifications <em>(Optional)</em></b><small>Requires a configured WhatsApp Business API provider.</small></div><Switch checked={channels.whatsapp_enabled} onChange={() => setMessage('WhatsApp delivery is unavailable until a supported WhatsApp Business API provider is configured.')} label="WhatsApp notifications" disabled/></div>
              <div className="nt-channel-actions"><small>Email delivery requires a server-side provider configuration.</small><button className="nt-save" onClick={() => void saveChannels()} disabled={savingKey === 'channels'}>{savingKey === 'channels' ? 'Saving…' : 'Save Channels'}</button></div>
            </div>
          </section>
          <section className="nt-card nt-history">
            <div className="nt-history-head"><div className="nt-card-title"><span className="nt-icon"><Clock3 size={25}/></span><div><h3>Notification History</h3><p>Recent notifications and alerts from your store.</p></div></div><button className="nt-mark-all" onClick={() => void markAll()} disabled={!unread}><Check size={16}/> Mark All as Read</button></div>
            <div className="nt-filters">
              <div className="nt-tabs">{(['all','customer','inventory','sales'] as const).map(k => <button key={k} className={category === k ? 'active' : ''} onClick={() => {setCategory(k);setPage(0)}}>{k === 'all' ? 'All' : k === 'customer' ? 'Enquiries' : k === 'inventory' ? 'Inventory' : 'Sales'}</button>)}</div>
              <select value={status} onChange={e => {setStatus(e.target.value as typeof status);setPage(0)}} aria-label="Filter notification status"><option value="all">All Status</option><option value="unread">Unread</option><option value="read">Read</option></select>
            </div>
            <div className="nt-history-list">
              {visible.length === 0 ? <div className="nt-empty"><Bell size={28}/><b>No notifications found</b><span>New store alerts will appear here when events are generated.</span></div> : visible.map(n => {
                const Icon = iconFor(n.category)
                return <div className={`nt-history-row${n.is_read ? '' : ' unread'}`} key={n.id}>
                  <span className={`nt-history-icon ${n.category}`}><Icon size={22}/></span><button type="button" className="nt-history-copy nt-history-open" onClick={() => { if (n.category === 'inventory') navigate('/admin/stock?tab=alerts'); else if (n.category === 'sales') navigate('/admin/shop-sales') }}><b>{n.title}</b><span>{n.description}</span></button><time>{fmt(n.created_at)}</time><span className={`nt-status ${n.is_read ? 'read' : 'unread'}`}>{n.is_read ? 'Read' : 'Unread'}</span>
                  <div className="nt-menu-wrap"><button className="nt-more" aria-label="Notification actions" onClick={e => { e.stopPropagation(); setMenu(menu === n.id ? null : n.id) }}><MoreVertical size={18}/></button>{menu === n.id && <div className="nt-menu">{n.category === 'customer' && n.related_record_id && <><button onClick={() => void setEnquiryStatus(n, 'in_progress')}><Clock3 size={15}/>Mark Enquiry In Progress</button><button onClick={() => void setEnquiryStatus(n, 'resolved')}><CheckCircle2 size={15}/>Mark Enquiry Resolved</button></>}<button onClick={() => void markRead(n.id, !n.is_read)}><CheckCheck size={15}/>{n.is_read ? 'Mark Unread' : 'Mark as Read'}</button><button className="danger" onClick={() => void remove(n.id)}><Trash2 size={15}/>Delete</button></div>}</div>
                </div>
              })}
            </div>
            {filtered.length > pageSize && <div className="nt-pagination"><span>{page * pageSize + 1}–{Math.min((page + 1) * pageSize, filtered.length)} of {filtered.length}</span><button disabled={page === 0} onClick={() => setPage(p => p - 1)}>Previous</button><button disabled={(page + 1) * pageSize >= filtered.length} onClick={() => setPage(p => p + 1)}>Next</button></div>}
          </section>
        </div>
      </div>
    </>}
  </div></AdminLayout>
}
export default function NotificationsSettings() { return <AdminGate><Manager /></AdminGate> }
