import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import type { ReactNode } from 'react'
import {
  AlertTriangle, Camera, Check, CheckCircle2, ChevronRight, ClipboardList,
  Eye, EyeOff, Home, KeyRound, Laptop, Lock, LogOut, Mail, Monitor, Pencil, Phone,
  RefreshCw, ShieldCheck, Smartphone, UserRound, Users, X, Clock, Copy,
} from 'lucide-react'
import AdminLayout from '../components/AdminLayout'
import AdminGate from '../components/AdminGate'
import AdminAccountManager from '../components/AdminAccountManager'
import { requireSupabase } from '../../lib/supabase'
import '../admin.css'
import './security-account.css'

type Notice = { kind: 'ok' | 'error' | 'info'; text: string } | null
type Profile = { id: string; email: string; name: string; phone: string; role: string; createdAt: string; avatarUrl: string | null; avatarPath: string | null }
type Factor = { id: string; factor_type: string; status: string; friendly_name?: string }
type LogRow = { id: string; activity_type: string; description: string; created_at: string; actor_user_id: string }

function roleLabel(role: string) {
  const r = role.toLowerCase()
  if (r === 'owner') return 'Owner'
  if (r === 'admin') return 'Admin'
  if (r === 'staff') return 'Staff'
  return role || 'Unassigned'
}
function dateLabel(value: string) {
  if (!value) return 'Not available'
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? 'Not available' : d.toLocaleDateString('en-LK', { month: 'short', day: 'numeric', year: 'numeric' })
}
function browserLabel() {
  const ua = navigator.userAgent
  const browser = /Edg\//.test(ua) ? 'Microsoft Edge' : /Chrome\//.test(ua) ? 'Google Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Browser session'
  const os = /Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'macOS' : /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' : /Linux/.test(ua) ? 'Linux' : 'Operating system unavailable'
  return `${os} · ${browser}`
}

function SectionCard({ icon, title, description, action, children, className = '' }: { icon: ReactNode; title: string; description: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return <section className={`sa-card ${className}`}><header className="sa-card-head"><span className="sa-card-icon">{icon}</span><div className="sa-card-title"><h3>{title}</h3><p>{description}</p></div>{action}</header><div className="sa-card-body">{children}</div></section>
}

function PasswordField({ label, value, onChange, visible, onToggle, autoComplete }: { label: string; value: string; onChange: (v: string) => void; visible: boolean; onToggle: () => void; autoComplete: string }) {
  return <label className="sa-field"><span>{label} <b>*</b></span><div className="sa-input-wrap"><input type={visible ? 'text' : 'password'} value={value} onChange={e => onChange(e.target.value)} autoComplete={autoComplete} required /><button type="button" onClick={onToggle} aria-label={visible ? 'Hide password' : 'Show password'}>{visible ? <EyeOff size={17}/> : <Eye size={17}/>}</button></div></label>
}

function Manager() {
  const supabase = useMemo(() => requireSupabase(), [])
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [notice, setNotice] = useState<Notice>(null)
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [savingProfile, setSavingProfile] = useState(false)
  const [avatarFile, setAvatarFile] = useState<File | null>(null)
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null)
  const avatarRef = useRef<HTMLInputElement>(null)

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPasswords, setShowPasswords] = useState([false, false, false])
  const [savingPassword, setSavingPassword] = useState(false)
  const [currentPin, setCurrentPin] = useState('')
  const [newPin, setNewPin] = useState('')
  const [confirmPin, setConfirmPin] = useState('')
  const [savingPin, setSavingPin] = useState(false)

  const [factors, setFactors] = useState<Factor[]>([])
  const [mfaLoading, setMfaLoading] = useState(false)
  const [enrollment, setEnrollment] = useState<{ id: string; qr: string; secret: string; challengeId?: string } | null>(null)
  const [mfaCode, setMfaCode] = useState('')
  const [mfaModal, setMfaModal] = useState<'enroll' | 'disable' | null>(null)
  const [logs, setLogs] = useState<LogRow[]>([])
  const [logsError, setLogsError] = useState('')
  const [logSearch, setLogSearch] = useState('')
  const [logFilter, setLogFilter] = useState('all')
  const [loggingOut, setLoggingOut] = useState(false)

  const addLog = useCallback(async (activityType: string, description: string) => {
    const { data } = await supabase.auth.getUser()
    if (!data.user) return
    const { error } = await supabase.from('security_activity_logs').insert({ actor_user_id: data.user.id, activity_type: activityType, description })
    if (error) console.warn('Security activity could not be recorded:', error.message)
  }, [supabase])

  const load = useCallback(async () => {
    setLoading(true); setLoadError(''); setLogsError('')
    try {
      const { data: authData, error: authError } = await supabase.auth.getUser()
      if (authError) throw authError
      if (!authData.user) throw new Error('Your session has expired. Please sign in again.')
      const u = authData.user
      const meta = u.user_metadata ?? {}
      const role = String(u.app_metadata?.role ?? 'Unassigned')
      let avatarUrl: string | null = typeof meta.avatar_url === 'string' ? meta.avatar_url : null
      const avatarPath = typeof meta.avatar_path === 'string' ? meta.avatar_path : null
      if (avatarPath) {
        const { data: signed } = await supabase.storage.from('admin-avatars').createSignedUrl(avatarPath, 3600)
        avatarUrl = signed?.signedUrl ?? null
      }
      const p: Profile = { id: u.id, email: u.email ?? '', name: String(meta.full_name ?? meta.name ?? [meta.firstName, meta.lastName].filter(Boolean).join(' ') ?? ''), phone: String(meta.phone ?? ''), role, createdAt: u.created_at ?? '', avatarUrl, avatarPath }
      setProfile(p); setName(p.name); setPhone(p.phone)
      const { data: factorData, error: factorError } = await supabase.auth.mfa.listFactors()
      if (factorError) throw factorError
      setFactors((factorData.all ?? []) as Factor[])
      const { data: logData, error: logError } = await supabase.from('security_activity_logs').select('id,activity_type,description,created_at,actor_user_id').order('created_at', { ascending: false }).limit(50)
      if (logError) setLogsError(logError.message)
      else setLogs((logData ?? []) as LogRow[])
    } catch (e) { setLoadError(e instanceof Error ? e.message : 'Could not load account security details.') }
    finally { setLoading(false) }
  }, [supabase])
  useEffect(() => { void load() }, [load])

  useEffect(() => {
    if (!avatarFile) { setAvatarPreview(null); return }
    const url = URL.createObjectURL(avatarFile)
    setAvatarPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [avatarFile])

  const passwordRules = [
    { label: 'At least 8 characters', ok: newPassword.length >= 8 },
    { label: 'One uppercase letter (A–Z)', ok: /[A-Z]/.test(newPassword) },
    { label: 'One lowercase letter (a–z)', ok: /[a-z]/.test(newPassword) },
    { label: 'One number (0–9)', ok: /\d/.test(newPassword) },
    { label: 'One special character (!@#$...)', ok: /[^A-Za-z0-9]/.test(newPassword) },
  ]
  const passwordValid = passwordRules.every(r => r.ok)
  const activeTotp = factors.find(f => f.factor_type === 'totp' && f.status === 'verified')
  const hasAnyMfa = Boolean(activeTotp)

  const saveProfile = async () => {
    if (!profile || savingProfile) return
    if (!name.trim()) { setNotice({ kind: 'error', text: 'Enter your full name.' }); return }
    if (phone && !/^\+?[0-9 ()-]{7,20}$/.test(phone)) { setNotice({ kind: 'error', text: 'Enter a valid phone number.' }); return }
    setSavingProfile(true); setNotice(null)
    try {
      let avatarPath = profile.avatarPath
      if (avatarFile) {
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(avatarFile.type)) throw new Error('Use a JPG, PNG or WebP image.')
        if (avatarFile.size > 2 * 1024 * 1024) throw new Error('Profile images must be 2 MB or smaller.')
        const ext = avatarFile.type === 'image/png' ? 'png' : avatarFile.type === 'image/webp' ? 'webp' : 'jpg'
        const path = `${profile.id}/avatar.${ext}`
        const { error: uploadError } = await supabase.storage.from('admin-avatars').upload(path, avatarFile, { upsert: true, contentType: avatarFile.type })
        if (uploadError) throw new Error(`Profile image upload failed: ${uploadError.message}. Run the security migration and check the admin-avatars bucket policies.`)
        avatarPath = path
      }
      const { error } = await supabase.auth.updateUser({ data: { full_name: name.trim(), phone: phone.trim(), avatar_path: avatarPath } })
      if (error) throw error
      await addLog('profile_updated', 'Updated account profile details.')
      setAvatarFile(null); setEditing(false); await load(); setNotice({ kind: 'ok', text: 'Profile updated successfully.' })
    } catch (e) { setNotice({ kind: 'error', text: e instanceof Error ? e.message : 'Could not update profile.' }) }
    finally { setSavingProfile(false) }
  }

  const changePassword = async () => {
    if (!profile || savingPassword) return
    setNotice(null)
    if (!currentPassword) { setNotice({ kind: 'error', text: 'Enter your current password.' }); return }
    if (!passwordValid) { setNotice({ kind: 'error', text: 'Your new password does not meet all requirements.' }); return }
    if (newPassword !== confirmPassword) { setNotice({ kind: 'error', text: 'New password and confirmation do not match.' }); return }
    if (newPassword === currentPassword) { setNotice({ kind: 'error', text: 'Choose a password different from your current password.' }); return }
    setSavingPassword(true)
    try {
      const { error: verifyError } = await supabase.auth.signInWithPassword({ email: profile.email, password: currentPassword })
      if (verifyError) throw new Error('Current password is incorrect or could not be verified.')
      const { error } = await supabase.auth.updateUser({ password: newPassword })
      if (error) throw error
      await addLog('password_changed', 'Account password was changed.')
      setCurrentPassword(''); setNewPassword(''); setConfirmPassword('')
      setNotice({ kind: 'ok', text: 'Password updated successfully.' })
    } catch (e) { setNotice({ kind: 'error', text: e instanceof Error ? e.message : 'Could not update password.' }) }
    finally { setSavingPassword(false) }
  }

  const changeAdminPin = async () => {
    if (savingPin) return
    setNotice(null)
    if (!/^\d{4}$/.test(currentPin) || !/^\d{4}$/.test(newPin) || !/^\d{4}$/.test(confirmPin)) {
      setNotice({ kind: 'error', text: 'All PIN fields must contain exactly four digits.' }); return
    }
    if (newPin !== confirmPin) { setNotice({ kind: 'error', text: 'New PIN and confirmation do not match.' }); return }
    if (newPin === currentPin) { setNotice({ kind: 'error', text: 'Choose a different PIN.' }); return }
    setSavingPin(true)
    try {
      const { data, error } = await supabase.functions.invoke('manage-admin-pin', { body: { action: 'change', currentPin, pin: newPin } })
      if (error) throw new Error(error.message)
      if (data?.error) throw new Error(data.error)
      await addLog('pin_changed', 'Administrator dashboard PIN was changed.')
      setCurrentPin(''); setNewPin(''); setConfirmPin('')
      setNotice({ kind: 'ok', text: 'Your dashboard PIN has been changed successfully.' })
    } catch (e) { setNotice({ kind: 'error', text: e instanceof Error ? e.message : 'Could not change dashboard PIN.' }) }
    finally { setSavingPin(false) }
  }

  const startEnrollment = async () => {
    setMfaLoading(true); setNotice(null)
    try {
      const { data, error } = await supabase.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'AFA Store Admin' })
      if (error) throw error
      setEnrollment({ id: data.id, qr: data.totp.qr_code, secret: data.totp.secret })
      setMfaCode(''); setMfaModal('enroll')
    } catch (e) { setNotice({ kind: 'error', text: e instanceof Error ? e.message : 'Could not start 2FA enrollment.' }) }
    finally { setMfaLoading(false) }
  }
  const verifyEnrollment = async () => {
    if (!enrollment || !/^\d{6}$/.test(mfaCode)) { setNotice({ kind: 'error', text: 'Enter the 6-digit code from your authenticator app.' }); return }
    setMfaLoading(true)
    try {
      const { data: challenge, error: challengeError } = await supabase.auth.mfa.challenge({ factorId: enrollment.id })
      if (challengeError) throw challengeError
      const { error } = await supabase.auth.mfa.verify({ factorId: enrollment.id, challengeId: challenge.id, code: mfaCode })
      if (error) throw error
      await addLog('mfa_enabled', 'Two-factor authentication was enabled.')
      setEnrollment(null); setMfaModal(null); setMfaCode(''); await load(); setNotice({ kind: 'ok', text: 'Two-factor authentication is enabled and verified.' })
    } catch (e) { setNotice({ kind: 'error', text: e instanceof Error ? e.message : 'Could not verify authenticator code.' }) }
    finally { setMfaLoading(false) }
  }
  const disableMfa = async () => {
    if (!activeTotp) return
    setMfaLoading(true)
    try {
      const { data: challenge, error: challengeError } = await supabase.auth.mfa.challenge({ factorId: activeTotp.id })
      if (challengeError) throw challengeError
      const { error: verifyError } = await supabase.auth.mfa.verify({ factorId: activeTotp.id, challengeId: challenge.id, code: mfaCode })
      if (verifyError) throw verifyError
      const { error } = await supabase.auth.mfa.unenroll({ factorId: activeTotp.id })
      if (error) throw error
      await addLog('mfa_disabled', 'Two-factor authentication was disabled.')
      setMfaModal(null); setMfaCode(''); await load(); setNotice({ kind: 'ok', text: 'Two-factor authentication was disabled.' })
    } catch (e) { setNotice({ kind: 'error', text: e instanceof Error ? e.message : 'Could not disable 2FA.' }) }
    finally { setMfaLoading(false) }
  }
  const signOutOthers = async () => {
    if (!window.confirm('Sign out all other sessions for this account? Your current session will remain active.')) return
    setLoggingOut(true); setNotice(null)
    try {
      const { error } = await supabase.auth.signOut({ scope: 'others' })
      if (error) throw error
      await addLog('sessions_revoked', 'Signed out all other active sessions.')
      setNotice({ kind: 'ok', text: 'Other sessions have been signed out.' })
    } catch (e) { setNotice({ kind: 'error', text: e instanceof Error ? e.message : 'Could not sign out other sessions.' }) }
    finally { setLoggingOut(false) }
  }

  const visibleLogs = logs.filter(log => {
    const q = logSearch.toLowerCase()
    const matchesText = !q || `${log.activity_type} ${log.description}`.toLowerCase().includes(q)
    return matchesText && (logFilter === 'all' || log.activity_type.startsWith(logFilter))
  })
  const initials = (profile?.name || profile?.email || 'A').split(/[\s@]+/).filter(Boolean).slice(0, 2).map(s => s[0]?.toUpperCase()).join('')

  return <AdminLayout>
    <div className="sa-page">
      <nav className="sa-crumb" aria-label="Breadcrumb"><Link to="/admin" aria-label="Dashboard"><Home size={17}/></Link><ChevronRight size={14}/><span>Settings</span><ChevronRight size={14}/><strong>Security &amp; Account</strong></nav>
      <div className="sa-page-title"><span className="sa-title-icon"><ShieldCheck size={38}/></span><div><h2>Security &amp; Account</h2><p>Manage your account, login security, admin access and activity logs.</p></div></div>
      {notice && <div className={`sa-notice ${notice.kind}`} role={notice.kind === 'error' ? 'alert' : 'status'}><span>{notice.kind === 'error' ? <AlertTriangle size={17}/> : <CheckCircle2 size={17}/>}</span>{notice.text}<button type="button" onClick={() => setNotice(null)} aria-label="Dismiss"><X size={16}/></button></div>}
      {loading ? <div className="sa-loading"><RefreshCw className="sa-spin" size={20}/> Loading account security…</div> : loadError ? <div className="sa-load-error"><AlertTriangle size={24}/><strong>Account security could not be loaded</strong><p>{loadError}</p><button type="button" className="sa-btn primary" onClick={() => void load()}><RefreshCw size={16}/> Retry</button></div> : <div className="sa-grid">
        <div className="sa-column">
          <SectionCard icon={<UserRound size={26}/>} title="Admin Profile" description="Your account information and profile details." action={<button type="button" className="sa-btn outline" onClick={() => { setEditing(v => !v); setNotice(null) }}><Pencil size={16}/>{editing ? 'Cancel Edit' : 'Edit Profile'}</button>}>
            <div className="sa-profile">
              <div className="sa-avatar-wrap"><div className="sa-avatar">{(avatarPreview || profile?.avatarUrl) ? <img src={avatarPreview || profile?.avatarUrl || ''} alt="Admin profile"/> : <span>{initials}</span>}</div>{editing && <button type="button" className="sa-camera" aria-label="Choose profile picture" onClick={() => avatarRef.current?.click()}><Camera size={16}/></button>}<input ref={avatarRef} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={e => setAvatarFile(e.target.files?.[0] ?? null)}/></div>
              <div className="sa-profile-details">{editing ? <div className="sa-edit-fields"><label className="sa-field"><span>Full Name *</span><input value={name} onChange={e => setName(e.target.value)} maxLength={100}/></label><label className="sa-field"><span>Phone Number</span><input value={phone} onChange={e => setPhone(e.target.value)} maxLength={24} placeholder="+94 77 123 4567"/></label><p className="sa-muted">Email and account role are managed by your authentication administrator.</p><button type="button" className="sa-btn primary" onClick={() => void saveProfile()} disabled={savingProfile}>{savingProfile ? 'Saving…' : 'Save Profile'}</button></div> : <><div className="sa-name-row"><strong>{profile?.name || 'Admin account'}</strong><span className="sa-role">{roleLabel(profile?.role ?? '')}</span></div><p><Mail size={15}/>{profile?.email}</p><p><Phone size={15}/>{profile?.phone || 'No phone number added'}</p><p><Clock size={15}/>Joined {dateLabel(profile?.createdAt ?? '')}</p></>}</div>
            </div>
          </SectionCard>

          <SectionCard icon={<ShieldCheck size={26}/>} title="Dashboard Security PIN" description="Change the four-digit PIN required after administrator login.">
            <div className="sa-pin-grid">
              <label className="sa-field"><span>Current PIN *</span><input type="password" inputMode="numeric" autoComplete="off" maxLength={4} value={currentPin} onChange={e=>setCurrentPin(e.target.value.replace(/\D/g,'').slice(0,4))} placeholder="••••"/></label>
              <label className="sa-field"><span>New PIN *</span><input type="password" inputMode="numeric" autoComplete="new-password" maxLength={4} value={newPin} onChange={e=>setNewPin(e.target.value.replace(/\D/g,'').slice(0,4))} placeholder="••••"/></label>
              <label className="sa-field"><span>Confirm New PIN *</span><input type="password" inputMode="numeric" autoComplete="new-password" maxLength={4} value={confirmPin} onChange={e=>setConfirmPin(e.target.value.replace(/\D/g,'').slice(0,4))} placeholder="••••"/></label>
            </div>
            <p className="sa-muted">Your PIN is verified by the secure manage-admin-pin Edge Function. It is never stored as plain text.</p>
            <div className="sa-actions"><button type="button" className="sa-btn primary" onClick={()=>void changeAdminPin()} disabled={savingPin || currentPin.length!==4 || newPin.length!==4 || confirmPin.length!==4}><KeyRound size={16}/>{savingPin?'Changing PIN…':'Change Dashboard PIN'}</button></div>
          </SectionCard>

          <SectionCard icon={<KeyRound size={26}/>} title="Change Password" description="Update your account password.">
            <div className="sa-password-grid"><div className="sa-password-fields">
              <PasswordField label="Current Password" value={currentPassword} onChange={setCurrentPassword} visible={showPasswords[0]} onToggle={() => setShowPasswords(v => v.map((x,i) => i===0?!x:x))} autoComplete="current-password"/>
              <PasswordField label="New Password" value={newPassword} onChange={setNewPassword} visible={showPasswords[1]} onToggle={() => setShowPasswords(v => v.map((x,i) => i===1?!x:x))} autoComplete="new-password"/>
              <PasswordField label="Confirm New Password" value={confirmPassword} onChange={setConfirmPassword} visible={showPasswords[2]} onToggle={() => setShowPasswords(v => v.map((x,i) => i===2?!x:x))} autoComplete="new-password"/>
              <div className="sa-strength"><span className={`sa-strength-bar ${passwordRules.filter(r=>r.ok).length >= 5 ? 'full' : passwordRules.filter(r=>r.ok).length >= 3 ? 'mid' : ''}`} style={{ width: `${passwordRules.filter(r=>r.ok).length * 20}%` }}/><b>{newPassword ? (passwordValid ? 'Strong' : 'Needs improvement') : 'Password strength'}</b></div>
            </div><div className="sa-rules"><strong>Password must contain:</strong>{passwordRules.map(r=><p key={r.label} className={r.ok?'valid':''}>{r.ok?<Check size={15}/>:<span className="sa-rule-dot"/>}{r.label}</p>)}</div></div>
            <div className="sa-actions"><button type="button" className="sa-btn primary" onClick={() => void changePassword()} disabled={savingPassword || !currentPassword || !newPassword || !confirmPassword}><Lock size={16}/>{savingPassword?'Updating…':'Update Password'}</button></div>
          </SectionCard>

          <SectionCard icon={<Users size={26}/>} title="Current Admin Access" description="Your signed-in administrator account.">
            <div className="sa-access-current"><div className="sa-user-avatar">{initials}</div><div className="sa-user-copy"><strong>{profile?.name || 'Current account'}</strong><small>{profile?.email}</small></div><span className="sa-role">{roleLabel(profile?.role ?? '')}</span><span className="sa-status"><i/>Signed in</span></div>
          </SectionCard>
          <AdminAccountManager />
        </div>

        <div className="sa-column">
          <SectionCard icon={<ShieldCheck size={26}/>} title="Two-Factor Authentication (2FA)" description="Add an extra layer of security to your account." action={<span className={`sa-status-pill ${hasAnyMfa?'enabled':'disabled'}`}>{hasAnyMfa?'2FA is enabled':'2FA not enabled'}</span>}>
            <div className="sa-feature-row"><Lock size={23}/><div><strong>Two-Factor Authentication</strong><small>Verify your identity using an authenticator app.</small></div><button type="button" role="switch" aria-checked={hasAnyMfa} aria-label="Two-factor authentication" className={`sa-switch ${hasAnyMfa?'on':''}`} onClick={() => { setMfaCode(''); if (hasAnyMfa) setMfaModal('disable'); else void startEnrollment() }} disabled={mfaLoading}><i/></button></div>
            <div className="sa-2fa-actions"><span className={`sa-status ${hasAnyMfa?'':'muted'}`}><Check size={15}/>{hasAnyMfa?'Verified authenticator factor': 'Authenticator app not configured'}</span><button type="button" className="sa-btn outline" onClick={() => hasAnyMfa ? (setMfaModal('disable'),setMfaCode('')) : void startEnrollment()} disabled={mfaLoading}><ShieldCheck size={16}/>{mfaLoading?'Please wait…':hasAnyMfa?'Manage 2FA':'Set Up 2FA'}</button><button type="button" className="sa-btn outline" onClick={() => setNotice({kind:'info',text:'Supabase Auth TOTP does not expose recovery-code generation in this project. Store your authenticator backup securely; recovery-code management is not available here.'})}><ClipboardList size={16}/>Recovery Codes</button></div>
          </SectionCard>

          <SectionCard icon={<Monitor size={26}/>} title="Active Sessions & Devices" description="Review this signed-in session and revoke other sessions." action={<button type="button" className="sa-btn outline" onClick={() => void signOutOthers()} disabled={loggingOut}><LogOut size={16}/>{loggingOut?'Signing out…':'Sign Out Other Sessions'}</button>}>
            <div className="sa-session"><span className="sa-device-icon">{/Android|iPhone|iPad/.test(navigator.userAgent)?<Smartphone size={24}/>:<Laptop size={25}/>}</span><div className="sa-session-copy"><strong>{browserLabel()}</strong><small>Current authenticated session · Location is not provided by the auth session</small></div><span className="sa-current">Current</span></div>
            <p className="sa-muted sa-session-note">Supabase Auth exposes the current session to this browser, but this app does not have a trusted endpoint for listing or revoking individual remote devices. “Sign Out Other Sessions” uses the provider's supported session revocation.</p>
          </SectionCard>

          <SectionCard icon={<ClipboardList size={26}/>} title="Security Activity Log" description="Recorded account and security changes." action={<button type="button" className="sa-btn outline" onClick={() => void load()}><RefreshCw size={15}/>Refresh Logs</button>}>
            <div className="sa-log-tools"><input value={logSearch} onChange={e=>setLogSearch(e.target.value)} placeholder="Search activity…" aria-label="Search security activity"/><select value={logFilter} onChange={e=>setLogFilter(e.target.value)} aria-label="Filter activity"><option value="all">All Activity</option><option value="profile">Profile</option><option value="password">Password</option><option value="mfa">2FA</option><option value="sessions">Sessions</option></select></div>
            {logsError ? <div className="sa-log-empty"><AlertTriangle size={20}/><strong>Activity log unavailable</strong><small>{logsError}. Apply the included security migration and check RLS.</small></div> : visibleLogs.length ? <div className="sa-log-list">{visibleLogs.map(log=><div className="sa-log-row" key={log.id}><span className={`sa-log-icon ${log.activity_type.includes('password')?'gold':log.activity_type.includes('mfa')?'gold':''}`}>{log.activity_type.includes('password')?<KeyRound size={17}/>:log.activity_type.includes('mfa')?<ShieldCheck size={17}/>:log.activity_type.includes('session')?<Monitor size={17}/>:<UserRound size={17}/>}</span><div className="sa-log-copy"><strong>{log.activity_type.split('_').join(' ').replace(/\b\w/g,c=>c.toUpperCase())}</strong><small>{log.description}</small></div><time>{new Date(log.created_at).toLocaleString('en-LK',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})}</time></div>)}</div> : <div className="sa-log-empty"><ClipboardList size={25}/><strong>No security activity recorded</strong><small>Account changes made through this page will appear here after the security migration is applied.</small></div>}
          </SectionCard>
        </div>
      </div>}

      {mfaModal && <div className="sa-modal-backdrop" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget){setMfaModal(null);setEnrollment(null)}}}><section className="sa-modal" role="dialog" aria-modal="true" aria-labelledby="sa-mfa-title"><header><div><h3 id="sa-mfa-title">{mfaModal==='enroll'?'Set up authenticator app':'Disable two-factor authentication'}</h3><p>{mfaModal==='enroll'?'Scan the QR code with an authenticator app, then verify the 6-digit code.':'Verify your authenticator code before disabling 2FA.'}</p></div><button type="button" onClick={()=>{setMfaModal(null);setEnrollment(null)}} aria-label="Close"><X size={19}/></button></header>{mfaModal==='enroll' && enrollment && <div className="sa-enroll"><img src={enrollment.qr.startsWith('data:')?enrollment.qr:`data:image/svg+xml;utf8,${encodeURIComponent(enrollment.qr)}`} alt="Authenticator QR code"/><p>Can't scan? Enter this setup key manually:</p><code>{enrollment.secret}</code><button type="button" className="sa-copy" onClick={()=>{void navigator.clipboard?.writeText(enrollment.secret);setNotice({kind:'ok',text:'Setup key copied.'})}}><Copy size={14}/>Copy setup key</button></div>}{mfaModal==='disable' && <p className="sa-modal-warning">Disabling 2FA reduces account security. You must verify a current authenticator code.</p>}<label className="sa-field"><span>6-digit authenticator code</span><input inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={mfaCode} onChange={e=>setMfaCode(e.target.value.replace(/\D/g,'').slice(0,6))} placeholder="000000"/></label><footer><button type="button" className="sa-btn outline" onClick={()=>{setMfaModal(null);setEnrollment(null)}}>Cancel</button><button type="button" className="sa-btn primary" disabled={mfaLoading || mfaCode.length!==6 || (mfaModal==='enroll'&&!enrollment)} onClick={()=>void (mfaModal==='enroll'?verifyEnrollment():disableMfa())}>{mfaLoading?'Verifying…':mfaModal==='enroll'?'Verify & Enable':'Verify & Disable'}</button></footer></section></div>}
    </div>
  </AdminLayout>
}

export default function SecurityAccount() {
  return <AdminGate><Manager/></AdminGate>
}
