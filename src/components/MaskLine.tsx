import type { ReactNode } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { maskLine } from '../lib/textMotion'
import './MaskLine.css'

interface Props {
  children: ReactNode
  /** Delay in seconds before this line rises (use it to stagger lines). */
  delay?: number
  /** true: a parent motion element with hidden/show variants triggers it. false: it plays once when scrolled into view. */
  inherit?: boolean
  /** For text that sits inside a flex or inline layout. */
  inline?: boolean
}

/** One line of a heading with the premium mask reveal. Put it INSIDE the h1/h2 so the heading stays a real heading. */
export default function MaskLine({ children, delay = 0, inherit = false, inline = false }: Props) {
  const reduced = useReducedMotion() ?? false
  const trigger = inherit
    ? {}
    : { initial: reduced ? false : 'hidden', whileInView: 'show', viewport: { once: true, amount: 0.6 } }

  return (
    <span className={`mask-line${inline ? ' mask-line--inline' : ''}`}>
      <motion.span className="mask-in" variants={maskLine} custom={delay} {...trigger}>
        {children}
      </motion.span>
    </span>
  )
}
