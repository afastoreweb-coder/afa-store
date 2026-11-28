import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence } from 'framer-motion'
import LogoAnimation from '../../components/LogoAnimation'
import { useAuth } from '../../context/AuthContext'
import { markWelcomed } from '../../lib/welcome'
import { takeReturnPath } from '../../lib/wishlist'

/**
 * Shared behaviour of the Login and Sign Up pages:
 * - someone who is already signed in is sent away from the form,
 * - after a real, successful sign-in the existing logo animation plays, then the customer returns to the page they came from.
 */
export function useAuthFlow() {
  const navigate = useNavigate()
  const { user, loading } = useAuth()
  const [playing, setPlaying] = useState(false)
  // True from the moment we try to sign in, so the "already signed in" redirect does not cut the animation short.
  const attempting = useRef(false)

  const goBack = useCallback(() => navigate(takeReturnPath() ?? '/', { replace: true }), [navigate])

  useEffect(() => {
    if (!loading && user && !attempting.current) goBack()
  }, [loading, user, goBack])

  const finish = useCallback(() => {
    markWelcomed()
    goBack()
  }, [goBack])

  const begin = useCallback(() => {
    attempting.current = true
  }, [])
  const fail = useCallback(() => {
    attempting.current = false
  }, [])
  const succeed = useCallback(() => setPlaying(true), [])

  const welcome: ReactNode = <AnimatePresence>{playing && <LogoAnimation onDone={finish} />}</AnimatePresence>
  return { begin, fail, succeed, welcome }
}
