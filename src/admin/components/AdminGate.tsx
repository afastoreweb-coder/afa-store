import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Lock } from 'lucide-react'
import { getSupabase } from '../../lib/supabase'

type GateState = 'checking' | 'unconfigured' | 'signed-out' | 'forbidden' | 'ok'

/**
 * Only the store owner may manage products. This reads the signed-in user's trusted `app_metadata.role` (the same claim
 * the Supabase RLS policies check). It is a convenience for the UI: the database policies are what actually enforce access.
 */
export default function AdminGate({ children }: { children: ReactNode }) {
  const [state, setState] = useState<GateState>('checking')

  useEffect(() => {
    const supabase = getSupabase()
    if (!supabase) { setState('unconfigured'); return }
    let alive = true
    const apply = (user: { app_metadata?: Record<string, unknown> } | null | undefined) => {
      if (!alive) return
      setState(!user ? 'signed-out' : user.app_metadata?.role === 'admin' ? 'ok' : 'forbidden')
    }
    supabase.auth.getSession().then(({ data }) => apply(data.session?.user))
    const { data } = supabase.auth.onAuthStateChange((_event, session) => apply(session?.user))
    return () => { alive = false; data.subscription.unsubscribe() }
  }, [])

  if (state === 'ok') return <>{children}</>
  if (state === 'checking') return <p className="adm-loading" role="status">Checking access…</p>

  const message = {
    unconfigured: ['Database not connected', 'Supabase is not configured for this build, so products cannot be loaded. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY and reload.'],
    'signed-out': ['Sign in required', 'Sign in with the store owner account to manage products.'],
    forbidden: ['Owner access only', 'This account is not authorised to manage products.'],
  }[state]

  return (
    <div className="adm-product-empty" role="alert">
      <Lock size={32} aria-hidden="true" />
      <strong>{message[0]}</strong>
      <span>{message[1]}</span>
      {state === 'signed-out' && <Link className="adm-add-product" to="/login">Sign in</Link>}
    </div>
  )
}
