import { useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Info, Loader2, Mail } from 'lucide-react'
import AuthShell from '../../components/auth/AuthShell'
import { AuthField } from '../../components/auth/AuthField'
import { requestPasswordReset, toAuthMessage } from '../../lib/authService'
import { validateEmail } from '../../lib/authValidation'

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [formError, setFormError] = useState('')
  const [sentTo, setSentTo] = useState('')
  const [busy, setBusy] = useState(false)
  const inFlight = useRef(false)
  const emailRef = useRef<HTMLInputElement>(null)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (inFlight.current) return
    setFormError('')
    setSentTo('')
    const problem = validateEmail(email)
    setError(problem)
    if (problem) return emailRef.current?.focus()
    inFlight.current = true
    setBusy(true)
    try {
      await requestPasswordReset(email)
      setSentTo(email.trim())
    } catch (err) {
      const m = toAuthMessage(err)
      if (m.field === 'email') setError(m.message)
      else setFormError(m.message)
    } finally {
      inFlight.current = false
      setBusy(false)
    }
  }

  return (
    <AuthShell
      titleLead="Forgot"
      titleAccent="Password?"
      subtitle="No worries! Enter your email address and we'll send you a link to reset your password."
    >
      <form className="afa-form" onSubmit={onSubmit} noValidate aria-busy={busy || undefined}>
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
            if (error) setError('')
          }}
          error={error}
        />

        {formError && (
          <p className="afa-form-error" role="alert">
            {formError}
          </p>
        )}

        <button type="submit" className="afa-gold-btn" disabled={busy} aria-busy={busy || undefined}>
          {busy ? (
            <>
              <Loader2 size={18} className="afa-spin" aria-hidden="true" /> Sending…
            </>
          ) : (
            <>
              Send Reset Link <ArrowRight size={18} aria-hidden="true" />
            </>
          )}
        </button>

        <div className="afa-divider afa-divider--link">
          <Link to="/login" className="afa-link afa-back-login">
            <ArrowLeft size={14} aria-hidden="true" /> Back to Log In
          </Link>
        </div>

        {/* Confirmation is worded so it never reveals whether the email has an account. */}
        <div className="afa-panel" role="status">
          <Info size={20} strokeWidth={1.6} aria-hidden="true" />
          <p>
            {sentTo
              ? `If an account exists for ${sentTo}, a reset link is on its way. If you don't see it, please check your spam folder.`
              : "Reset emails can take a few minutes to arrive. If you don't see it, please check your spam folder."}
          </p>
        </div>
      </form>
    </AuthShell>
  )
}
