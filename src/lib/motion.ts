import type { Variants } from 'framer-motion'
import { TEXT_EASE } from './textMotion'

/** Section / block entrance: soft fade + 28px rise. */
export const fadeUp: Variants = {
  hidden: { opacity: 0, y: 28 },
  show: (delay: number = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.7, ease: TEXT_EASE, delay },
  }),
}

/** Parent that staggers its children (product grids, trust strip, category tiles). */
export const stagger = (gap = 0.08, start = 0.05): Variants => ({
  hidden: {},
  show: { transition: { staggerChildren: gap, delayChildren: start } },
})

/** Child of a stagger parent. */
export const item: Variants = {
  hidden: { opacity: 0, y: 24, scale: 0.98 },
  show: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.6, ease: TEXT_EASE },
  },
}

/** Route change. */
export const page: Variants = {
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.45, ease: TEXT_EASE } },
  exit: { opacity: 0, y: -8, transition: { duration: 0.2, ease: 'easeIn' } },
}
