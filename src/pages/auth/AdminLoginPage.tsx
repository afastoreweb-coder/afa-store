
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, Loader2, ShieldCheck } from 'lucide-react'
import AuthShell from '../../components/auth/AuthShell'
import { getSupabase, setAuthRememberPreference } from '../../lib/supabase'
import { clearPinVerified, enforceReloginAfterRefresh } from '../../lib/adminSession'

export default function AdminLoginPage() {
  const navigate = useNavigate()
  const [remember, setRemember] = useState(true)
  const [busy, setBusy] = useState(false)
  const [checking, setChecking] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    const supabase = getSupabase()

    if (!supabase) {
      setError('Supabase is not configured.')
      setChecking(false)
      return
    }

    enforceReloginAfterRefresh(supabase)
      .then(async (refreshed) => {
        if (!active) return

        if (refreshed) {
          setChecking(false)
          return
        }

        const { data, error: sessionError } = await supabase.auth.getSession()

        if (!active) return

        if (sessionError) {
          setError('Could not validate your admin session.')
        } else if (data.session?.user.app_metadata?.role === 'admin') {
          navigate('/admin/pin', { replace: true })
          return
        }

        setChecking(false)
      })
      .catch(() => {
        if (active) {
          setError('Could not validate your admin session.')
          setChecking(false)
        }
      })

    return () => {
      active = false
    }
  }, [navigate])

  async function signInWithGoogle() {
    if (busy) return

    const supabase = getSupabase()

    if (!supabase) {
      setError('Supabase is not configured.')
      return
    }

    setBusy(true)
    setError('')

    try {
      setAuthRememberPreference(remember)

      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/admin/pin`,
        },
      })

      if (oauthError) throw oauthError

      clearPinVerified()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in could not be started.')
      setBusy(false)
    }
  }

  if (checking) {
    return (
      <main className="afa-auth">
        <p className="adm-loading" role="status">
          Checking admin session…
        </p>
      </main>
    )
  }

  return (
    <AuthShell
      titleLead="Admin"
      titleAccent="Portal"
      subtitle="Sign in with your authorised AFA Store Google administrator account."
      backTo="/"
      backLabel="Back to Store"
    >
      <div className="afa-form" aria-busy={busy || undefined}>
        <button
          type="button"
          className="afa-gold-btn"
          onClick={signInWithGoogle}
          disabled={busy}
        >
          {busy ? (
            <>
              <Loader2 size={18} className="afa-spin" />
              Connecting to Google…
            </>
          ) : (
            <>
              Continue with Google
              <ArrowRight size={18} />
            </>
          )}
        </button>

        <label className="afa-check">
          <input
            type="checkbox"
            checked={remember}
            onChange={(event) => setRemember(event.target.checked)}
          />
          <span className="afa-check-box" aria-hidden="true" />
          Remember me
        </label>

        {error && (
          <p className="afa-form-error" role="alert">
            {error}
          </p>
        )}

        <p className="afa-switch">
          <ShieldCheck size={14} aria-hidden="true" />
          Restricted to authorised administrators
        </p>
      </div>
    </AuthShell>
  )
}
