import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, Loader2, LockKeyhole, Mail } from 'lucide-react'
import AuthShell from '../../components/auth/AuthShell'
import { AuthField, PasswordField } from '../../components/auth/AuthField'
import { getSupabase, setAuthRememberPreference } from '../../lib/supabase'
import { validateEmail } from '../../lib/authValidation'
import { clearPinVerified, enforceReloginAfterRefresh } from '../../lib/adminSession'

export default function AdminLoginPage() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(true)
  const [emailError, setEmailError] = useState('')
  const [passwordError, setPasswordError] = useState('')
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)
  const [checking, setChecking] = useState(true)
  const emailRef = useRef<HTMLInputElement>(null)
  const passwordRef = useRef<HTMLInputElement>(null)
  const submitting = useRef(false)

  useEffect(() => {
    let active = true
    const supabase = getSupabase()
    if (!supabase) {
      setChecking(false)
      return
    }
    // After a browser refresh the saved session is cleared first, so the password is asked again.
    enforceReloginAfterRefresh(supabase).then(async (refreshed) => {
      if (!active) return
      if (refreshed) { setChecking(false); return }
      const { data } = await supabase.auth.getSession()
      if (!active) return
      if (data.session?.user.app_metadata?.role === 'admin') navigate('/admin/pin', { replace: true })
      setChecking(false)
    }).catch(() => { if (active) setChecking(false) })
    return () => { active = false }
  }, [navigate])

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting.current) return

    const nextEmailError = validateEmail(email)
    const nextPasswordError = password ? '' : 'Enter your password.'
    setEmailError(nextEmailError)
    setPasswordError(nextPasswordError)
    setFormError('')
    if (nextEmailError) return emailRef.current?.focus()
    if (nextPasswordError) return passwordRef.current?.focus()

    const supabase = getSupabase()
    if (!supabase) {
      setFormError('Admin sign-in is not configured. Please contact the store owner.')
      return
    }

    submitting.current = true
    setBusy(true)
    try {
      setAuthRememberPreference(remember)
      const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
      if (error) throw error

      if (data.user?.app_metadata?.role !== 'admin') {
        await supabase.auth.signOut()
        setFormError('This account is not authorised for the admin dashboard.')
        return
      }

      // Always show the PIN page after a password sign-in.
      clearPinVerified()
      navigate('/admin/pin', { replace: true })
    } catch (error) {
      const message = error instanceof Error ? error.message.toLowerCase() : ''
      if (message.includes('invalid login credentials')) {
        setFormError('Incorrect email address or password. Please try again.')
      } else if (message.includes('email not confirmed')) {
        setFormError('Please verify your email address before logging in.')
      } else if (message.includes('fetch') || message.includes('network')) {
        setFormError('Unable to connect. Check your internet connection and try again.')
      } else {
        setFormError('Unable to sign in. Please try again.')
      }
    } finally {
      submitting.current = false
      setBusy(false)
    }
  }

  if (checking) return <main className="afa-auth"><p className="adm-loading" role="status">Checking admin session…</p></main>

  return (
    <AuthShell
      titleLead="Admin"
      titleAccent="Portal"
      subtitle="Sign in with your authorised AFA Store administrator account."
      backTo="/"
      backLabel="Back to Store"
    >
      <form className="afa-form" onSubmit={onSubmit} noValidate aria-busy={busy || undefined}>
        <AuthField
          ref={emailRef}
          label="Admin email address"
          icon={Mail}
          type="email"
          inputMode="email"
          autoComplete="username"
          value={email}
          onChange={(value) => { setEmail(value); setEmailError('') }}
          onBlur={() => email && setEmailError(validateEmail(email))}
          error={emailError}
        />
        <PasswordField
          ref={passwordRef}
          label="Password"
          autoComplete="current-password"
          value={password}
          onChange={(value) => { setPassword(value); setPasswordError('') }}
          error={passwordError}
        />
        <div className="afa-row">
          <label className="afa-check">
            <input type="checkbox" checked={remember} onChange={(event) => setRemember(event.target.checked)} />
            <span className="afa-check-box" aria-hidden="true" />
            Remember me
          </label>
          <Link to="/forgot-password" className="afa-link">Forgot Password?</Link>
        </div>
        {formError && <p className="afa-form-error" role="alert">{formError}</p>}
        <button type="submit" className="afa-gold-btn" disabled={busy} aria-busy={busy || undefined}>
          {busy ? <><Loader2 size={18} className="afa-spin" aria-hidden="true" /> Signing in…</> : <>Admin Sign In <ArrowRight size={18} aria-hidden="true" /></>}
        </button>
        <p className="afa-switch"><LockKeyhole size={14} aria-hidden="true" /> Restricted to authorised administrators</p>
      </form>
    </AuthShell>
  )
}
