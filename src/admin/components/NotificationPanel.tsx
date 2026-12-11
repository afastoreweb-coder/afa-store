import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Bell, Check, CheckCheck, ChevronLeft, ChevronRight, Clock3,
  MessageSquare, MoreVertical, Package, RefreshCw, TrendingUp, Trash2,
} from 'lucide-react'
import { getSupabase } from '../../lib/supabase'
import './NotificationPanel.css'

type Category = 'customer' | 'inventory' | 'sales'
type FilterCategory = 'all' | Category
type StatusFilter = 'all' | 'unread' | 'read'
type Notice = {
  id: string
  category: Category
  event_type: string
  title: string
  description: string
  related_record_id: string | null
  is_read: boolean
  created_at: string
}

const PAGE_SIZE = 8
const iconFor = (category: Category) => category === 'customer'
  ? MessageSquare
  : category === 'inventory' ? Package : TrendingUp

function formatDate(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('en-LK', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(date)
}

function destination(notice: Notice) {
  if (notice.category === 'customer') return '/admin/settings/notifications'
  if (notice.category === 'inventory') return '/admin/stock?tab=alerts'
  return '/admin/shop-sales'
}

export default function NotificationPanel({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate()
  const supabase = useMemo(() => getSupabase(), [])
  const [items, setItems] = useState<Notice[]>([])
  const [category, setCategory] = useState<FilterCategory>('all')
  const [status, setStatus] = useState<StatusFilter>('all')
  const [page, setPage] = useState(0)
  const [menu, setMenu] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    if (!supabase) {
      setItems([])
      setError('Connect Supabase to load store notifications.')
      setLoading(false)
      return
    }
    try {
      const [{ data, error: queryError }, { data: channel, error: channelError }] = await Promise.all([
        supabase.from('notifications')
          .select('id,category,event_type,title,description,related_record_id,is_read,created_at')
          .order('created_at', { ascending: false })
          .limit(200),
        supabase.from('notification_channels').select('dashboard_enabled').maybeSingle(),
      ])
      if (queryError) throw queryError
      if (channelError) throw channelError
      if (channel?.dashboard_enabled === false) {
        setItems([])
      } else {
        setItems((data ?? []) as Notice[])
      }
      setError('')
    } catch (e) {
      const message = (e as { message?: string })?.message
      setError(message || 'Could not load notifications.')
    } finally {
      setLoading(false)
    }
  }, [supabase])

  useEffect(() => { void load() }, [load])

  useEffect(() => {
    if (!supabase) return
    const channel = supabase.channel('afa-header-notification-panel')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications' }, () => { void load() })
      .subscribe()
    return () => { void supabase.removeChannel(channel) }
  }, [supabase, load])

  const filtered = items.filter((item) =>
    (category === 'all' || item.category === category) &&
    (status === 'all' || (status === 'unread' ? !item.is_read : item.is_read)),
  )
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const safePage = Math.min(page, pageCount - 1)
  const visible = filtered.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE)
  const unread = items.filter((item) => !item.is_read).length

  const updateRead = async (id: string, isRead: boolean) => {
    if (!supabase) return
    const { error: updateError } = await supabase.from('notifications').update({ is_read: isRead }).eq('id', id)
    if (updateError) {
      setError(updateError.message)
      return
    }
    setItems((current) => current.map((item) => item.id === id ? { ...item, is_read: isRead } : item))
    setMenu(null)
  }

  const markAllRead = async () => {
    if (!supabase || unread === 0) return
    const { error: updateError } = await supabase.from('notifications').update({ is_read: true }).eq('is_read', false)
    if (updateError) {
      setError(updateError.message)
      return
    }
    setItems((current) => current.map((item) => ({ ...item, is_read: true })))
    setMenu(null)
  }

  const deleteNotice = async (notice: Notice) => {
    if (!supabase) return
    const confirmed = window.confirm(`Permanently delete this notification?\n\n${notice.title}`)
    if (!confirmed) return

    const { error: deleteError } = await supabase.from('notifications').delete().eq('id', notice.id)
    if (deleteError) {
      setError(deleteError.message)
      setMenu(null)
      return
    }
    setItems((current) => current.filter((item) => item.id !== notice.id))
    setMenu(null)
  }

  const openNotice = async (notice: Notice) => {
    if (!notice.is_read) await updateRead(notice.id, true)
    onClose()
    navigate(destination(notice))
  }

  return (
    <section className="afa-notification-panel" role="dialog" aria-label="Recent notifications" onClick={(event) => event.stopPropagation()}>
      <div className="afa-np-heading">
        <div className="afa-np-title">
          <span className="afa-np-clock"><Clock3 size={24} /></span>
          <div><h2>Recent Important Alerts</h2><p>Recent notifications and alerts from your store.</p></div>
        </div>
        <button type="button" className="afa-np-mark-all" onClick={() => void markAllRead()} disabled={unread === 0}>
          <Check size={16} /> Mark All as Read
        </button>
      </div>

      <div className="afa-np-filters">
        <div className="afa-np-tabs" aria-label="Filter by notification category">
          {(['all', 'customer', 'inventory', 'sales'] as FilterCategory[]).map((key) => (
            <button type="button" key={key} className={category === key ? 'active' : ''} onClick={() => { setCategory(key); setPage(0) }}>
              {key === 'all' ? 'All' : key === 'customer' ? 'Enquiries' : key === 'inventory' ? 'Inventory' : 'Sales'}
            </button>
          ))}
        </div>
        <select aria-label="Filter notification status" value={status} onChange={(event) => { setStatus(event.target.value as StatusFilter); setPage(0) }}>
          <option value="all">All Status</option>
          <option value="unread">Unread</option>
          <option value="read">Read</option>
        </select>
      </div>

      {error && <div className="afa-np-error">{error}</div>}
      {loading ? (
        <div className="afa-np-empty"><RefreshCw className="afa-np-spin" size={22} /> Loading alerts…</div>
      ) : visible.length === 0 ? (
        <div className="afa-np-empty"><Bell size={25} /><b>No notifications found</b><span>New important store alerts will appear here.</span></div>
      ) : (
        <div className="afa-np-list">
          {visible.map((notice) => {
            const Icon = iconFor(notice.category)
            return (
              <article className={`afa-np-row${notice.is_read ? '' : ' unread'}`} key={notice.id}>
                <span className={`afa-np-icon ${notice.category}`}><Icon size={22} /></span>
                <button type="button" className="afa-np-copy" onClick={() => void openNotice(notice)}>
                  <b>{notice.title}</b><span>{notice.description}</span>
                </button>
                <time>{formatDate(notice.created_at)}</time>
                <span className={`afa-np-status ${notice.is_read ? 'read' : 'unread'}`}>{notice.is_read ? 'Read' : 'Unread'}</span>
                <div className="afa-np-menu-wrap">
                  <button type="button" className="afa-np-more" aria-label={`Actions for ${notice.title}`} aria-expanded={menu === notice.id} onClick={() => setMenu(menu === notice.id ? null : notice.id)}>
                    <MoreVertical size={18} />
                  </button>
                  {menu === notice.id && (
                    <div className="afa-np-menu">
                      <button type="button" onClick={() => void updateRead(notice.id, !notice.is_read)}>
                        <CheckCheck size={15} /> {notice.is_read ? 'Mark Unread' : 'Mark as Read'}
                      </button>
                      <button type="button" onClick={() => void openNotice(notice)}>View alert</button>
                      <button type="button" className="danger" onClick={() => void deleteNotice(notice)}>
                        <Trash2 size={15} /> Delete Notification
                      </button>
                    </div>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      )}

      <div className="afa-np-pagination">
        <span>{filtered.length ? `${safePage * PAGE_SIZE + 1}–${Math.min((safePage + 1) * PAGE_SIZE, filtered.length)} of ${filtered.length}` : '0 alerts'}</span>
        <button type="button" aria-label="Previous notifications" disabled={safePage === 0} onClick={() => setPage((current) => Math.max(0, current - 1))}><ChevronLeft size={16} /> Previous</button>
        <button type="button" aria-label="Next notifications" disabled={(safePage + 1) * PAGE_SIZE >= filtered.length} onClick={() => setPage((current) => current + 1)}>Next <ChevronRight size={16} /></button>
      </div>
    </section>
  )
}
