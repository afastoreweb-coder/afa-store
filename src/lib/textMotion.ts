import type { Variants } from 'framer-motion'

/** Same easing curve the rest of the site already uses for its entrances. */
export const TEXT_EASE: [number, number, number, number] = [0.22, 0.8, 0.2, 1]

/**
 * Premium text entrance: calm opacity fade + a gentle 20px rise (no blur, no skew).
 * Use it on text only. `custom` is the delay in seconds, so a block of text can be staggered.
 * Children of a motion parent that has `hidden` / `show` variants pick it up automatically.
 */
export const textIn: Variants = {
  hidden: { opacity: 0, y: 20 },
  show: (delay: number = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.65, ease: TEXT_EASE, delay },
  }),
}

/**
 * Mask reveal: a line of text rises from behind an invisible edge (the .mask-line wrapper clips it).
 * `custom` is the delay in seconds, so several lines can follow each other.
 */
export const maskLine: Variants = {
  hidden: { y: '125%' },
  show: (delay: number = 0) => ({
    y: '0%',
    transition: { duration: 0.95, ease: TEXT_EASE, delay },
  }),
}
