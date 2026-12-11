import { useId, useRef, useState, type FormEvent } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowRight, Gift, Loader2, Mail, Smartphone, Sparkles, type LucideIcon } from 'lucide-react'
import { textIn } from '../lib/textMotion'
import { validateEmail } from '../lib/authValidation'
import './NewsletterSection.css'

/**
 * Real product photo: silver / Natural Titanium iPhone 16 Pro Max, transparent background.
 * The file MUST exist at  public/products/iphone-16-pro-max-silver.png  (served as /products/iphone-16-pro-max-silver.png).
 * BASE_URL keeps the path correct if the app is deployed under a sub-path.
 */
export const NEWSLETTER_PHONE_IMAGE = `${import.meta.env.BASE_URL}products/iphone-16-pro-max-silver.png`.replace(/\/{2,}/g, '/')

export interface NewsletterBenefit {
  id: string
  title: string
  text: string
  icon: LucideIcon
}

export const DEFAULT_BENEFITS: NewsletterBenefit[] = [
  { id: 'latest', title: 'Latest Products', text: 'Be the first to know', icon: Smartphone },
  { id: 'offers', title: 'Exclusive Offers', text: 'Special deals & discounts', icon: Gift },
  { id: 'arrivals', title: 'New Arrivals', text: 'Latest Apple products', icon: Sparkles },
]

interface Props {
  eyebrow?: string
  /** @deprecated The design has no separate title; kept so existing callers still compile. */
  headingLead?: string
  /** @deprecated See headingLead. */
  headingAccent?: string
  /** Large headline text. */
  description?: string
  placeholder?: string
  buttonLabel?: string
  benefits?: NewsletterBenefit[]
  /** Product photo for the right-hand side (a path under /public or an https URL). Use a transparent PNG/WebP of the real phone. */
  imageSrc?: string
  imageAlt?: string
  /**
   * Called with a valid email. Resolve only when the backend has really accepted the subscription: success is shown
   * only then. Leave undefined until the backend exists; the form then says sign-up is not available yet.
   */
  onSubscribe?: (email: string) => Promise<void>
}

type Status = { kind: 'idle' } | { kind: 'success'; text: string } | { kind: 'info'; text: string } | { kind: 'error'; text: string }

/** Premium newsletter panel. Shown on the home page directly above the global footer. */
export default function NewsletterSection({
  eyebrow = 'STAY UPDATED',
  description = 'Be the first to know about new arrivals, exclusive offers and the latest Apple products at AFA iPhone Store.',
  placeholder = 'Enter your email address',
  buttonLabel = 'Subscribe Now',
  benefits = DEFAULT_BENEFITS,
  imageSrc = NEWSLETTER_PHONE_IMAGE,
  imageAlt = 'Natural Titanium iPhone 16 Pro Max',
  onSubscribe,
}: Props) {
  const uid = useId()
  const reduced = useReducedMotion() ?? false
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [status, setStatus] = useState<Status>({ kind: 'idle' })
  const [busy, setBusy] = useState(false)
  const inFlight = useRef(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const inputId = `${uid}-email`
  const errId = `${uid}-err`
  const statusId = `${uid}-status`

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (inFlight.current) return
    setStatus({ kind: 'idle' })
    const problem = validateEmail(email)
    setError(problem)
    if (problem) return inputRef.current?.focus()

    if (!onSubscribe) {
      setStatus({ kind: 'info', text: 'Newsletter sign-up is not available yet. Please check back soon.' })
      return
    }
    inFlight.current = true
    setBusy(true)
    try {
      await onSubscribe(email.trim())
      setStatus({ kind: 'success', text: 'Thank you for subscribing.' })
      setEmail('')
    } catch {
      setStatus({ kind: 'error', text: 'We could not subscribe you right now. Please try again.' })
    } finally {
      inFlight.current = false
      setBusy(false)
    }
  }

  const rise = (delay = 0) =>
    reduced ? {} : { variants: textIn, custom: delay, initial: 'hidden', whileInView: 'show', viewport: { once: true, amount: 0.3 } }

  return (
    <section className="newsletter" aria-labelledby={`${uid}-title`}>
      <div className="newsletter-panel">
        <div className="newsletter-glow" aria-hidden="true" />
        <div className="newsletter-arc" aria-hidden="true" />

        <div className="newsletter-copy">
          <motion.p className="newsletter-eyebrow" {...rise(0)}>
            <span aria-hidden="true" />
            {eyebrow}
          </motion.p>

          <motion.h2 id={`${uid}-title`} className="newsletter-title" {...rise(0.1)}>
            {description}
          </motion.h2>

          <motion.form className="newsletter-form" onSubmit={onSubmit} noValidate aria-busy={busy || undefined} {...rise(0.2)}>
            <div className="newsletter-field">
              <label htmlFor={inputId} className="newsletter-sr">
                Email address
              </label>
              <div className={`newsletter-input${error ? ' has-error' : ''}`}>
                <Mail size={20} strokeWidth={1.6} aria-hidden="true" />
                <input
                  ref={inputRef}
                  id={inputId}
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  placeholder={placeholder}
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value)
                    if (error) setError('')
                    if (status.kind !== 'idle') setStatus({ kind: 'idle' })
                  }}
                  aria-invalid={error ? true : undefined}
                  aria-describedby={[error ? errId : '', status.kind !== 'idle' ? statusId : ''].filter(Boolean).join(' ') || undefined}
                />
              </div>
            </div>
            <button type="submit" className="newsletter-btn" disabled={busy} aria-busy={busy || undefined}>
              {busy ? <Loader2 size={18} className="newsletter-spin" aria-hidden="true" /> : null}
              {busy ? 'Subscribing…' : buttonLabel}
              {!busy && <ArrowRight size={18} aria-hidden="true" />}
            </button>
          </motion.form>

          {error && (
            <p id={errId} className="newsletter-msg is-error">
              {error}
            </p>
          )}
          {/* Always in the page so screen readers announce text added to it. */}
          <p id={statusId} role="status" className={`newsletter-msg${status.kind === 'error' ? ' is-error' : ''}${status.kind === 'idle' ? ' is-empty' : ''}`}>
            {status.kind === 'idle' ? '' : status.text}
          </p>

          <motion.ul className="newsletter-benefits" {...rise(0.3)}>
            {benefits.map((b) => (
              <li key={b.id}>
                <span className="newsletter-benefit-icon" aria-hidden="true">
                  <b.icon size={24} strokeWidth={1.5} />
                </span>
                <span className="newsletter-benefit-text">
                  <strong>{b.title}</strong>
                  <span>{b.text}</span>
                </span>
              </li>
            ))}
          </motion.ul>
        </div>

        <div className="newsletter-visual">
          <div className="newsletter-stage" aria-hidden="true" />
          <img
            src={imageSrc}
            alt={imageAlt}
            decoding="async"
            draggable={false}
            onError={(e) => {
              // Hide the broken image so its alt text never shows as stray text on the card.
              e.currentTarget.style.visibility = 'hidden'
              console.error(`[NewsletterSection] Image failed to load: ${imageSrc}. Put the file in public/products/.`)
            }}
          />
        </div>
      </div>
    </section>
  )
}
