
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Lock } from 'lucide-react'
import { getSupabase } from '../../lib/supabase'
import { enforceReloginAfterRefresh, isPinVerifiedThisLogin } from '../../lib/adminSession'

type GateState =
  | 'checking'
  | 'unconfigured'
  | 'signed-out'
  | 'forbidden'
  | 'pin-required'
  | 'ok'

export default function AdminGate({ children }: { children: ReactNode }) {
  const [state, setState] = useState<GateState>('checking')
  const navigate = useNavigate()

  useEffect(() => {
    const supabase = getSupabase()

    if (!supabase) {
      setState('unconfigured')
      return
    }

    let alive = true
    let checking = false

    const check = async () => {
      if (checking || !alive) return
      checking = true

      try {
        const { data, error } = await supabase.auth.getSession()

        if (error) throw error

        const user = data.session?.user

        if (!alive) return

        if (!user) {
          setState('signed-out')
          return
        }

        if (user.app_metadata?.role !== 'admin') {
          setState('forbidden')
          return
        }

        // The PIN page must be shown after every password sign-in, whatever the server remembers.
        if (!isPinVerifiedThisLogin()) {
          setState('pin-required')
          navigate('/admin/pin', { replace: true })
          return
        }

        const { data: pinStatus, error: pinError } =
          await supabase.functions.invoke('manage-admin-pin', {
            body: { action: 'status' },
          })

        if (!alive) return

        if (pinError || !pinStatus?.verified) {
          setState('pin-required')
          navigate('/admin/pin', { replace: true })
          return
        }

        setState('ok')
      } catch (error) {
        console.error('Admin access check failed:', error)

        if (alive) {
          setState('pin-required')
          navigate('/admin/pin', { replace: true })
        }
      } finally {
        checking = false
      }
    }

    let unsubscribe: (() => void) | undefined
    let interval: number | undefined

    const onFocus = () => {
      if (document.visibilityState === 'visible') {
        void check()
      }
    }

    // Require the admin account password again after a browser refresh (once per page load).
    void enforceReloginAfterRefresh(supabase).then((refreshed) => {
      if (!alive) return

      if (refreshed) {
        setState('signed-out')
        navigate('/admin/login', { replace: true })
        return
      }

      void check()

      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange(() => {
        void check()
      })
      unsubscribe = () => subscription.unsubscribe()

      interval = window.setInterval(() => {
        void check()
      }, 60_000)

      window.addEventListener('focus', onFocus)
      document.addEventListener('visibilitychange', onFocus)
    })

    return () => {
      alive = false
      unsubscribe?.()
      if (interval !== undefined) window.clearInterval(interval)
      window.removeEventListener('focus', onFocus)
      document.removeEventListener('visibilitychange', onFocus)
    }
  }, [navigate])

  if (state === 'ok') {
    return <>{children}</>
  }

  if (state === 'pin-required') {
    return (
      <p className="adm-loading" role="status">
        Redirecting to PIN verification…
      </p>
    )
  }

  if (state === 'checking') {
    return (
      <p className="adm-loading" role="status">
        Checking access…
      </p>
    )
  }

  const message = {
    unconfigured: [
      'Database not connected',
      'Supabase is not configured for this build, so products cannot be loaded. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY and reload.',
    ],
    'signed-out': [
      'Sign in required',
      'Sign in with your authorised administrator account to access the dashboard.',
    ],
    forbidden: [
      'Admin access only',
      'This account is not authorised to access the admin dashboard.',
    ],
    'pin-required': [
      'PIN verification required',
      'Verify your admin PIN to continue.',
    ],
    checking: ['', ''],
    ok: ['', ''],
  }[state]

  return (
    <div className="adm-product-empty" role="alert">
      <Lock size={32} aria-hidden="true" />
      <strong>{message[0]}</strong>
      <span>{message[1]}</span>

      {state === 'signed-out' && (
        <Link className="adm-add-product" to="/admin/login">
          Admin sign in
        </Link>
      )}
    </div>
  )
}
