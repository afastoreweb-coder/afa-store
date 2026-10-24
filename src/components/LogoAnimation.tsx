import { useEffect, useLayoutEffect, useRef } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { hideBootCover } from '../lib/welcome'
import { EMBLEM_512, BRAND_NAME } from './Logo'

interface Props {
  onDone: () => void
}

const DURATION_MS = 2800
const REDUCED_MS = 1000

/**
 * Welcome intro (home page, and after signing in): the gold AFA emblem fades in on black, a soft gold light
 * passes over it, and the screen fades away. About 2.8 s. With reduced motion it only shows the emblem briefly.
 */
export default function LogoAnimation({ onDone }: Props) {
  const reduced = useReducedMotion() ?? false
  const doneRef = useRef(onDone)
  doneRef.current = onDone

  // The intro is already painted black at this point, so the cover can go without any flash.
  useLayoutEffect(() => {
    hideBootCover()
  }, [])

  useEffect(() => {
    const id = window.setTimeout(() => doneRef.current(), reduced ? REDUCED_MS : DURATION_MS)
    return () => window.clearTimeout(id)
  }, [reduced])

  return (
    <motion.div
      className="logo-intro"
      role="status"
      aria-label={`Welcome to ${BRAND_NAME}`}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.4 }}
    >
      <div className="afa-intro-stage">
        <motion.div
          className="afa-intro-glow"
          aria-hidden="true"
          initial={reduced ? false : { opacity: 0, scale: 0.7 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 1.6, ease: 'easeOut' }}
        />
        <motion.img
          className="afa-intro-emblem"
          src={EMBLEM_512}
          width={512}
          height={479}
          alt=""
          draggable={false}
          initial={reduced ? false : { opacity: 0, scale: 0.88, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 1.2, ease: [0.22, 0.8, 0.2, 1] }}
        />
        {!reduced && <span className="afa-intro-sheen" aria-hidden="true" />}
      </div>
    </motion.div>
  )
}
