
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import type { User } from '@supabase/supabase-js'
import { requireSupabase } from '../lib/supabase'
import { resetWelcome } from '../lib/welcome'

export interface AppUser {
  id: string
  email: string | null
  displayName: string | null
  emailVerified: boolean
}

interface AuthValue {
  user: AppUser | null
  loading: boolean
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthValue | null>(null)

function mapUser(user: User | null): AppUser | null {
  if (!user) return null

  const firstName = user.user_metadata?.firstName ?? ''
  const lastName = user.user_metadata?.lastName ?? ''
  const metadataName =
    user.user_metadata?.full_name ??
    user.user_metadata?.name ??
    `${firstName} ${lastName}`.trim()

  return {
    id: user.id,
    email: user.email ?? null,
    displayName: metadataName || null,
    emailVerified: Boolean(user.email_confirmed_at),
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AppUser | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const supabase = requireSupabase()
    let mounted = true

    supabase.auth.getSession().then(({ data, error }) => {
      if (!mounted) return

      if (error) {
        console.error('Could not restore auth session:', error.message)
      }

      setUser(mapUser(data.session?.user ?? null))
      setLoading(false)
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return

      setUser(mapUser(session?.user ?? null))
      setLoading(false)
    })

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [])

  const value = useMemo<AuthValue>(
    () => ({
      user,
      loading,
      signOut: async () => {
        resetWelcome()

        const { error } = await requireSupabase().auth.signOut()

        if (error) throw error
      },
    }),
    [user, loading],
  )

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)

  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider')
  }

  return ctx
}
