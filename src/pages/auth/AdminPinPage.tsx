import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, KeyRound, Loader2, ShieldCheck } from 'lucide-react'
import AuthShell from '../../components/auth/AuthShell'
import { getSupabase } from '../../lib/supabase'
import { clearPinVerified, enforceReloginAfterRefresh, isPinVerifiedThisLogin, markPinVerified } from '../../lib/adminSession'

export default function AdminPinPage() {
  const navigate = useNavigate()
  const [mode, setMode] = useState<'checking' | 'setup' | 'verify' | 'reset'>('checking')
  const [pin, setPin] = useState('')
  const [currentPassword, setCurrentPassword] = useState('')
  const [confirmPin, setConfirmPin] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let active = true
    const supabase = getSupabase()
    if (!supabase) { setError('Supabase is not configured.'); setMode('verify'); return }
    enforceReloginAfterRefresh(supabase).then(async (refreshed) => {
      if (!active) return
      // A browser refresh requires the email and password again.
      if (refreshed) { navigate('/admin/login', { replace: true }); return }
      const { data } = await supabase.auth.getSession()
      if (!active) return
      const user = data.session?.user
      if (!user) { navigate('/admin/login', { replace: true }); return }
      if (user.app_metadata?.role !== 'admin') { clearPinVerified(); await supabase.auth.signOut(); navigate('/admin/login', { replace: true }); return }
      const { data: status, error: statusError } = await supabase.functions.invoke('manage-admin-pin', { body: { action: 'status' } })
      if (!active) return
      if (statusError) { setError(statusError.message || 'Could not check PIN status. Deploy the manage-admin-pin function.'); setMode('verify'); return }
      // Only skip this page if the PIN was already verified since the last password sign-in.
      if (status?.verified && isPinVerifiedThisLogin()) navigate('/admin', { replace: true })
      else setMode(status?.pinConfigured ? 'verify' : 'setup')
    }).catch(() => { if (active) { setError('Could not validate your admin session.'); setMode('verify') } })
    return () => { active = false }
  }, [navigate])

  async function submit(event: FormEvent) {
    event.preventDefault(); setError('')
    if (!/^\d{4}$/.test(pin)) { setError('Enter exactly four digits.'); return }
    if ((mode === 'setup' || mode === 'reset') && pin !== confirmPin) { setError('The PIN entries do not match.'); return }
    const supabase = getSupabase()
    if (!supabase) { setError('Supabase is not configured.'); return }
    setBusy(true)
    try {
      const { data, error: invokeError } = await supabase.functions.invoke('manage-admin-pin', { body: { action: mode === 'setup' ? 'setup' : mode === 'reset' ? 'reset' : 'verify', pin, currentPassword } })
      if (invokeError) throw new Error(invokeError.message)
      if (data?.error) throw new Error(data.error)
      markPinVerified()
      navigate('/admin', { replace: true })
    } catch (e) { setError(e instanceof Error ? e.message : 'PIN verification failed.'); setPin(''); setConfirmPin('') }
    finally { setBusy(false) }
  }

  if (mode === 'checking') return <main className="afa-auth"><p className="adm-loading" role="status">Checking PIN security…</p></main>
  return <AuthShell titleLead="Admin" titleAccent={mode === 'setup' ? 'PIN Setup' : mode === 'reset' ? 'PIN Reset' : 'Verification'} subtitle={mode === 'setup' ? 'Create your personal four-digit dashboard security PIN.' : mode === 'reset' ? 'Verify your account password and create a new dashboard PIN.' : 'Enter your four-digit PIN to continue to the AFA Store dashboard.'} backTo="/admin/login" backLabel="Back to Admin Login">
    <form className="afa-form" onSubmit={submit}>
      {mode === 'reset' && <label className="afa-field"><span>Current account password</span><input type="password" value={currentPassword} onChange={e => setCurrentPassword(e.target.value)} autoComplete="current-password" required /></label>}
      <label className="afa-field"><span>{mode === 'setup' || mode === 'reset' ? 'Create four-digit PIN' : 'Four-digit PIN'}</span><input value={pin} onChange={e => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))} inputMode="numeric" autoComplete="one-time-code" maxLength={4} pattern="[0-9]{4}" type="password" required autoFocus /></label>
      {(mode === 'setup' || mode === 'reset') && <label className="afa-field"><span>Confirm PIN</span><input value={confirmPin} onChange={e => setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 4))} inputMode="numeric" maxLength={4} pattern="[0-9]{4}" type="password" required /></label>}
      {error && <p className="afa-form-error" role="alert">{error}</p>}
      <button type="submit" className="afa-gold-btn" disabled={busy || pin.length !== 4 || ((mode === 'setup' || mode === 'reset') && confirmPin.length !== 4) || (mode === 'reset' && !currentPassword)}>{busy ? <><Loader2 size={18}/> Verifying…</> : <>{mode === 'setup' || mode === 'reset' ? <ShieldCheck size={18}/> : <KeyRound size={18}/>} {mode === 'setup' ? 'Create PIN & Continue' : mode === 'reset' ? 'Reset PIN & Continue' : 'Verify PIN'} <ArrowRight size={18}/></>}</button>
      {mode === 'verify' && <button type="button" className="afa-link" onClick={() => { setError(''); setMode('reset') }}>Forgot PIN? Reset using your account password</button>}
      {mode === 'reset' && <button type="button" className="afa-link" onClick={() => { setError(''); setMode('verify') }}>Back to PIN verification</button>}
      <p className="afa-switch">Your PIN is securely hashed and never stored as plain text.</p>
    </form>
  </AuthShell>
}
