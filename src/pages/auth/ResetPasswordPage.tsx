
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, Loader2, LockKeyhole } from 'lucide-react'
import AuthShell from '../../components/auth/AuthShell'
import { PasswordField } from '../../components/auth/AuthField'
import { requireSupabase } from '../../lib/supabase'
import { validateNewPassword } from '../../lib/authValidation'
import { toAuthMessage } from '../../lib/authService'

export default function ResetPasswordPage() {
  const navigate = useNavigate()

  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [passwordError, setPasswordError] = useState('')
  const [confirmError, setConfirmError] = useState('')
  const [formError, setFormError] = useState('')
  const [success, setSuccess] = useState(false)
  const [checking, setChecking] = useState(true)
  const [validSession, setValidSession] = useState(false)
  const [busy, setBusy] = useState(false)

  const inFlight = useRef(false)

  useEffect(() => {
    let active = true

    async function checkRecoverySession() {
      try {
        const { data, error } = await requireSupabase().auth.getSession()

        if (error) throw error

        if (active) {
          setValidSession(Boolean(data.session))
        }
      } catch {
        if (active) setValidSession(false)
      } finally {
        if (active) setChecking(false)
      }
    }

    void checkRecoverySession()

    return () => {
      active = false
    }
  }, [])

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (inFlight.current || busy || !validSession) return

    setFormError('')
    setPasswordError('')
    setConfirmError('')

    const passwordProblem = validateNewPassword(password)
    const confirmProblem = !confirm
      ? 'Confirm your new password.'
      : confirm !== password
        ? 'Passwords do not match.'
        : ''

    setPasswordError(passwordProblem)
    setConfirmError(confirmProblem)

    if (passwordProblem || confirmProblem) return

    inFlight.current = true
    setBusy(true)

    try {
      const { error } = await requireSupabase().auth.updateUser({
        password,
      })

      if (error) throw error

      // End the recovery session so the customer can log in normally.
      await requireSupabase().auth.signOut()

      setSuccess(true)
    } catch (err) {
      setFormError(toAuthMessage(err).message)
    } finally {
      inFlight.current = false
      setBusy(false)
    }
  }

  return (
    <AuthShell
      titleLead="Reset Your"
      titleAccent="Password"
      subtitle="Choose a new secure password for your AFA iPhone Store account."
    >
      {checking ? (
        <div className="afa-panel" role="status">
          <Loader2 size={20} className="afa-spin" aria-hidden="true" />
          <p>Verifying your password reset link…</p>
        </div>
      ) : success ? (
        <div className="afa-form">
          <div className="afa-panel" role="status">
            <LockKeyhole size={22} aria-hidden="true" />
            <p>
              Your password has been updated successfully.
              You can now log in using your new password.
            </p>
          </div>

          <button
            type="button"
            className="afa-gold-btn"
            onClick={() => navigate('/login', { replace: true })}
          >
            Continue to Log In
            <ArrowRight size={18} aria-hidden="true" />
          </button>
        </div>
      ) : !validSession ? (
        <div className="afa-form">
          <p className="afa-form-error" role="alert">
            This password reset link is invalid or has expired.
            Please request a new reset email.
          </p>

          <Link to="/forgot-password" className="afa-gold-btn">
            Request a New Link
            <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </div>
      ) : (
        <form
          className="afa-form"
          onSubmit={onSubmit}
          noValidate
          aria-busy={busy || undefined}
        >
          <PasswordField
            label="New password"
            autoComplete="new-password"
            value={password}
            onChange={(value) => {
              setPassword(value)
              setPasswordError('')
              setFormError('')
            }}
            error={passwordError}
          />

          <PasswordField
            label="Confirm new password"
            autoComplete="new-password"
            value={confirm}
            onChange={(value) => {
              setConfirm(value)
              setConfirmError('')
              setFormError('')
            }}
            error={confirmError}
          />

          {formError && (
            <p className="afa-form-error" role="alert">
              {formError}
            </p>
          )}

          <button
            type="submit"
            className="afa-gold-btn"
            disabled={busy}
            aria-busy={busy || undefined}
          >
            {busy ? (
              <>
                <Loader2
                  size={18}
                  className="afa-spin"
                  aria-hidden="true"
                />
                Updating password…
              </>
            ) : (
              <>
                Update Password
                <ArrowRight size={18} aria-hidden="true" />
              </>
            )}
          </button>

          <p className="afa-switch">
            Remembered your password? <Link to="/login">Log In</Link>
          </p>
        </form>
      )}
    </AuthShell>
  )
}
