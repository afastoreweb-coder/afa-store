import { useEffect } from 'react'
import { useLocation, useOutlet } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { page } from '../lib/motion'

/**
 * Replaces <Outlet /> in Layout. The old page fades up and out, the new page fades in from below.
 * The wrapper has the class "page-wrap"; motion.css already adjusts the hero/navbar rule for it.
 */
export default function PageTransition() {
  const location = useLocation()
  const outlet = useOutlet()
  const reduced = useReducedMotion()

  useEffect(() => {
    if (!location.hash) window.scrollTo(0, 0)
  }, [location.pathname, location.hash])

  if (reduced) return <>{outlet}</>

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={location.pathname}
        className="page-wrap"
        variants={page}
        initial="initial"
        animate="animate"
        exit="exit"
      >
        {outlet}
      </motion.div>
    </AnimatePresence>
  )
}
