import { useCallback, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AnimatePresence } from 'framer-motion'
import LogoAnimation from '../components/LogoAnimation'
import MaskLine from '../components/MaskLine'
import { getSupabase, isSupabaseConfigured } from '../lib/supabase'
import { markWelcomed } from '../lib/welcome'
import { takeReturnPath } from '../lib/wishlist'

export default function AuthPage({ mode }: { mode: 'login' | 'signup' }) {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [playing, setPlaying] = useState(false)
  const isLogin = mode === 'login'

  const finish = useCallback(() => {
    markWelcomed()
    navigate(takeReturnPath() ?? '/', { replace: true }) // back to the page the customer came from (e.g. /iphones)
  }, [navigate])

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setNotice('')
    const client = getSupabase()
    if (!client) {
      if (import.meta.env.DEV) {
        // Development preview only: no Supabase keys yet, so play the intro without creating a session.
        setPlaying(true)
        return
      }
      setError('Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to your .env file.')
      return
    }
    setBusy(true)
    if (isLogin) {
      const { error: err } = await client.auth.signInWithPassword({ email, password })
      setBusy(false)
      if (err) setError(err.message)
      else setPlaying(true)
    } else {
      const { data, error: err } = await client.auth.signUp({ email, password })
      setBusy(false)
      if (err) setError(err.message)
      else if (data.session) setPlaying(true)
      else setNotice('Account created. Check your email to confirm, then log in.')
    }
  }

  return (
    <main className="page-center">
      <form className="auth-card" onSubmit={onSubmit} noValidate={false}>
        <h1>
          <MaskLine key={isLogin ? 'login' : 'signup'}>{isLogin ? 'Welcome back' : 'Create your account'}</MaskLine>
        </h1>
        <label>
          Email
          <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label>
          Password
          <input
            type="password"
            required
            minLength={6}
            autoComplete={isLogin ? 'current-password' : 'new-password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        {!isSupabaseConfigured && import.meta.env.DEV && (
          <p className="form-msg" role="note">
            Preview mode: Supabase keys are not set, so this only plays the logo animation and does not sign you in.
          </p>
        )}
        {error && (
          <p className="form-msg error" role="alert">
            {error}
          </p>
        )}
        {notice && (
          <p className="form-msg" role="status">
            {notice}
          </p>
        )}
        <button type="submit" className="primary-btn" disabled={busy}>
          {busy ? 'Please wait…' : isLogin ? 'Log In' : 'Sign Up'}
        </button>
        <p className="alt">
          {isLogin ? (
            <>
              New here? <Link to="/signup">Sign Up</Link>
            </>
          ) : (
            <>
              Already have an account? <Link to="/login">Log In</Link>
            </>
          )}
        </p>
      </form>
      <AnimatePresence>{playing && <LogoAnimation onDone={finish} />}</AnimatePresence>
    </main>
  )
}
