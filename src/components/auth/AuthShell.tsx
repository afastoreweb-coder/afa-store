import { useId, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowLeft } from 'lucide-react'
import MaskLine from '../MaskLine'
import { BRAND_NAME, EMBLEM_192, EMBLEM_96 } from '../Logo'
import '../../pages/auth/Auth.css'

interface Props {
  /** Heading text before the gold word, e.g. "Welcome". */
  titleLead: string
  /** The gold-highlighted last word(s), e.g. "Back". */
  titleAccent: string
  subtitle: string
  /** "wide" is used by the sign-up form. */
  size?: 'default' | 'wide'
  children: ReactNode
  /** Rendered under the card (e.g. the trust row). */
  below?: ReactNode
  /** Destination and label of the link above the card. Defaults to Back to Home. */
  backTo?: string
  backLabel?: string
}

/** Shared frame for Login, Sign Up and Forgot Password: gold-lit dark backdrop, back link, branded card. */
export default function AuthShell({ titleLead, titleAccent, subtitle, size = 'default', children, below, backTo = '/', backLabel = 'Back to Home' }: Props) {
  const titleId = useId()
  const reduced = useReducedMotion() ?? false

  return (
    <main className="afa-auth">
      <div className="afa-auth-glow" aria-hidden="true" />
      <div className={`afa-auth-inner${size === 'wide' ? ' afa-auth-inner--wide' : ''}`}>
        <Link to={backTo} className="afa-auth-back">
          <ArrowLeft size={16} aria-hidden="true" />
          {backLabel}
        </Link>

        <motion.section
          className="afa-auth-card"
          aria-labelledby={titleId}
          initial={reduced ? false : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: [0.22, 0.8, 0.2, 1] }}
        >
          <div className="afa-auth-brand">
            <img
              src={EMBLEM_96}
              srcSet={`${EMBLEM_96} 1x, ${EMBLEM_192} 2x`}
              width={96}
              height={90}
              alt=""
              draggable={false}
            />
            <span className="afa-auth-brand-sub">{BRAND_NAME.replace(/^AFA\s*/i, '')}</span>
          </div>

          <h1 id={titleId} className="afa-auth-title">
            <MaskLine>
              {titleLead} <span className="afa-gold">{titleAccent}</span>
            </MaskLine>
          </h1>
          <p className="afa-auth-sub">{subtitle}</p>

          {children}
        </motion.section>

        {below}
      </div>
    </main>
  )
}
