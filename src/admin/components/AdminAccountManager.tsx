import { useCallback, useEffect, useState } from 'react'
import { CheckCircle2, RefreshCw, Shield, UserPlus, UserX } from 'lucide-react'
import { requireSupabase } from '../../lib/supabase'

type AdminUser = { id: string; email: string; name: string; created_at: string; last_sign_in_at: string | null; banned_until: string | null; email_confirmed_at: string | null }

export default function AdminAccountManager() {
  const [users, setUsers] = useState<AdminUser[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)

  const invoke = useCallback(async (payload: Record<string, unknown>) => {
    const { data, error } = await requireSupabase().functions.invoke('manage-admin-accounts', { body: payload })
    if (error) throw new Error(error.message || 'Could not contact the admin management service.')
    if (data?.error) throw new Error(String(data.error))
    return data
  }, [])
  const refresh = useCallback(async () => {
    setLoading(true)
    try {
      const data = await invoke({ action: 'list' })
      setUsers(Array.isArray(data.users) ? data.users : [])
    } catch (error) {
      setMessage({ kind: 'error', text: error instanceof Error ? error.message : 'Could not load admin accounts.' })
    } finally { setLoading(false) }
  }, [invoke])
  useEffect(() => { void refresh() }, [refresh])

  const invite = async () => {
    if (!name.trim() || !email.trim() || busy) return
    setBusy(true); setMessage(null)
    try {
      const data = await invoke({ action: 'invite', name: name.trim(), email: email.trim() })
      setName(''); setEmail('')
      setMessage({ kind: 'ok', text: String(data.message ?? 'Invitation sent.') })
      await refresh()
    } catch (error) { setMessage({ kind: 'error', text: error instanceof Error ? error.message : 'Could not invite admin.' }) }
    finally { setBusy(false) }
  }
  const setActive = async (user: AdminUser, active: boolean) => {
    if (busy) return
    const verb = active ? 'activate' : 'deactivate'
    if (!window.confirm(`Are you sure you want to ${verb} ${user.email}?`)) return
    setBusy(true); setMessage(null)
    try {
      const data = await invoke({ action: 'set_active', id: user.id, active })
      setMessage({ kind: 'ok', text: String(data.message ?? 'Account updated.') })
      await refresh()
    } catch (error) { setMessage({ kind: 'error', text: error instanceof Error ? error.message : 'Could not update admin account.' }) }
    finally { setBusy(false) }
  }

  return <section className="sa-card sa-admin-manager">
    <header className="sa-card-head"><span className="sa-card-icon"><Shield size={26}/></span><div className="sa-card-title"><h3>Admin Accounts</h3><p>Invite and manage individual administrator accounts.</p></div><button type="button" className="sa-btn outline" onClick={() => void refresh()} disabled={loading || busy}><RefreshCw size={15}/>Refresh</button></header>
    <div className="sa-card-body">
      <div className="sa-admin-invite"><label className="sa-field"><span>Admin name</span><input value={name} onChange={e => setName(e.target.value)} maxLength={100} placeholder="Full name"/></label><label className="sa-field"><span>Email address</span><input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="admin@example.com"/></label><button type="button" className="sa-btn primary" onClick={() => void invite()} disabled={busy || !name.trim() || !/^\S+@\S+\.\S+$/.test(email.trim())}><UserPlus size={16}/>{busy ? 'Please wait…' : 'Send Invite'}</button></div>
      <p className="sa-muted sa-admin-note">Invited admins receive a Supabase email to set their own password. The browser never receives the service-role key or creates privileged roles directly.</p>
      {message && <p className={`sa-admin-message ${message.kind}`} role={message.kind === 'error' ? 'alert' : 'status'}>{message.kind === 'ok' ? <CheckCircle2 size={15}/> : <UserX size={15}/>} {message.text}</p>}
      {loading ? <p className="sa-muted">Loading admin accounts…</p> : users.length ? <div className="sa-admin-list">{users.map(user => { const active = !user.banned_until || new Date(user.banned_until).getTime() < Date.now(); return <div className="sa-admin-row" key={user.id}><span className="sa-user-avatar">{(user.name || user.email || 'A').slice(0,1).toUpperCase()}</span><div className="sa-user-copy"><strong>{user.name || 'Administrator'}</strong><small>{user.email}</small><small>{user.email_confirmed_at ? 'Email verified' : 'Invitation pending'} · Added {new Date(user.created_at).toLocaleDateString('en-LK')}</small></div><span className={`sa-admin-state ${active ? 'active' : 'inactive'}`}>{active ? 'Active' : 'Inactive'}</span><button type="button" className="sa-btn outline" disabled={busy} onClick={() => void setActive(user, !active)}>{active ? 'Deactivate' : 'Activate'}</button></div> })}</div> : <p className="sa-muted">No administrator accounts were returned.</p>}
    </div>
  </section>
}
