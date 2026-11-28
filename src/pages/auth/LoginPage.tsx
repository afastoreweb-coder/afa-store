import { useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Loader2, Mail } from 'lucide-react'
import AuthShell from '../../components/auth/AuthShell'
import { AuthField, PasswordField } from '../../components/auth/AuthField'
import SocialButtons from '../../components/auth/SocialButtons'
import TrustRow from './TrustRow'
import { useAuthFlow } from './useAuthFlow'
import { signInWithEmail, signInWithProvider, toAuthMessage, type SocialProvider } from '../../lib/authService'
import { validateEmail } from '../../lib/authValidation'

export default function LoginPage() {
  const { begin, fail, succeed, welcome } = useAuthFlow()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(true)
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({})
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)
  const [social, setSocial] = useState<SocialProvider | null>(null)
  const emailRef = useRef<HTMLInputElement>(null)
  const passwordRef = useRef<HTMLInputElement>(null)
  const inFlight = useRef(false) // blocks a second submit before React has re-rendered

  async function run(action: () => Promise<void>) {
    if (inFlight.current) return
    inFlight.current = true
    setFormError('')
    begin()
    try {
      await action()
      succeed()
    } catch (err) {
      fail()
      const m = toAuthMessage(err)
      if (!m.silent) {
        if (m.field) setErrors((e) => ({ ...e, [m.field!]: m.message }))
        else setFormError(m.message)
      }
    } finally {
      inFlight.current = false
      setBusy(false)
      setSocial(null)
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (inFlight.current) return
    const next = {
      email: validateEmail(email),
      password: password ? '' : 'Enter your password.',
    }
    setErrors(next)
    if (next.email) return emailRef.current?.focus()
    if (next.password) return passwordRef.current?.focus()
    setBusy(true)
    void run(() => signInWithEmail(email, password, remember))
  }

  function onProvider(p: SocialProvider) {
    if (inFlight.current) return
    setErrors({})
    setSocial(p)
    void run(() => signInWithProvider(p, remember))
  }

  const working = busy || social !== null

  return (
    <AuthShell
      titleLead="Welcome"
      titleAccent="Back"
      subtitle="Log in to your AFA iPhone Store account to continue shopping."
      below={<TrustRow />}
    >
      <form className="afa-form" onSubmit={onSubmit} noValidate aria-busy={working || undefined}>
        <AuthField
          ref={emailRef}
          label="Email address"
          icon={Mail}
          type="email"
          inputMode="email"
          autoComplete="email"
          value={email}
          onChange={(v) => {
            setEmail(v)
            if (errors.email) setErrors((x) => ({ ...x, email: '' }))
          }}
          onBlur={() => email && setErrors((x) => ({ ...x, email: validateEmail(email) }))}
          error={errors.email}
        />
        <PasswordField
          ref={passwordRef}
          label="Password"
          autoComplete="current-password"
          value={password}
          onChange={(v) => {
            setPassword(v)
            if (errors.password) setErrors((x) => ({ ...x, password: '' }))
          }}
          error={errors.password}
        />

        <div className="afa-row">
          <label className="afa-check">
            <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
            <span className="afa-check-box" aria-hidden="true" />
            Remember me
          </label>
          <Link to="/forgot-password" className="afa-link">
            Forgot Password?
          </Link>
        </div>

        {formError && (
          <p className="afa-form-error" role="alert">
            {formError}
          </p>
        )}

        <button type="submit" className="afa-gold-btn" disabled={working} aria-busy={busy || undefined}>
          {busy ? (
            <>
              <Loader2 size={18} className="afa-spin" aria-hidden="true" /> Logging in…
            </>
          ) : (
            <>
              Log In <ArrowRight size={18} aria-hidden="true" />
            </>
          )}
        </button>

        <SocialButtons onProvider={onProvider} disabled={working} busy={social} />

        <p className="afa-switch">
          New here? <Link to="/signup">Sign Up</Link>
        </p>
      </form>
      {welcome}
    </AuthShell>
  )
}
