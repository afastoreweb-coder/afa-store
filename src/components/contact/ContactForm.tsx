import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AlertCircle, CheckCircle2, ChevronDown, Loader2, MessageSquare, Send, Tag, Mail, User } from 'lucide-react'
import { CONTACT_SUBJECTS, subjectFromKey } from '../../data/contactDetails'
import { EMAIL_PATTERN, MESSAGE_MAX, MESSAGE_MIN, submitContactMessage, type ContactPayload } from '../../lib/contactService'

interface Values {
  fullName: string
  email: string
  subject: string
  message: string
}
type Field = keyof Values
type Errors = Partial<Record<Field, string>>

const EMPTY: Values = { fullName: '', email: '', subject: '', message: '' }

function validate(v: Values): Errors {
  const e: Errors = {}
  if (!v.fullName.trim()) e.fullName = 'Please enter your full name.'
  else if (v.fullName.trim().length < 2) e.fullName = 'Your name looks too short.'
  if (!v.email.trim()) e.email = 'Please enter your email address.'
  else if (!EMAIL_PATTERN.test(v.email.trim())) e.email = 'Please enter a valid email address, like name@example.com.'
  if (!v.subject) e.subject = 'Please choose a subject.'
  const msg = v.message.trim()
  if (!msg) e.message = 'Please write your message.'
  else if (msg.length < MESSAGE_MIN) e.message = `Please write at least ${MESSAGE_MIN} characters.`
  else if (msg.length > MESSAGE_MAX) e.message = `Please keep your message under ${MESSAGE_MAX} characters.`
  return e
}

type Status = { kind: 'idle' } | { kind: 'sending' } | { kind: 'success'; via: 'supabase' | 'email-app' } | { kind: 'error'; text: string }

export default function ContactForm() {
  const [params] = useSearchParams()
  const presetSubject = subjectFromKey(params.get('subject'))
  const subjectLabel = (key: string) => CONTACT_SUBJECTS.find((s) => s.key === key)?.label ?? ''

  // /contact?subject=pre-owned&message=... (Enquire Now on a pre-owned phone) also prefills the message.
  const presetMessage = (params.get('message') ?? '').slice(0, MESSAGE_MAX)
  const [values, setValues] = useState<Values>({ ...EMPTY, subject: presetSubject, message: presetMessage })
  const [errors, setErrors] = useState<Errors>({})
  const [status, setStatus] = useState<Status>({ kind: 'idle' })
  const sending = useRef(false) // blocks a second submit before React has re-rendered the disabled button
  const [honeypot, setHoneypot] = useState('') // hidden field: people leave it empty, simple bots fill it in

  // /contact?subject=warranty (from the footer) preselects the topic, also when already on this page.
  useEffect(() => {
    if (presetSubject) setValues((v) => ({ ...v, subject: presetSubject }))
  }, [presetSubject])

  const set = (field: Field) => (ev: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const value = ev.target.value
    setValues((v) => ({ ...v, [field]: value }))
    if (errors[field]) setErrors((e) => ({ ...e, [field]: undefined }))
    if (status.kind === 'error' || status.kind === 'success') setStatus({ kind: 'idle' })
  }

  const blur = (field: Field) => () => {
    const msg = validate(values)[field]
    setErrors((e) => ({ ...e, [field]: msg }))
  }

  async function onSubmit(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault()
    if (sending.current) return
    const found = validate(values)
    setErrors(found)
    const firstBad = (['fullName', 'email', 'subject', 'message'] as Field[]).find((f) => found[f])
    if (firstBad) {
      ev.currentTarget.querySelector<HTMLElement>(`[name="${firstBad}"]`)?.focus()
      return
    }
    // A filled-in hidden field means a bot: pretend success, send nothing.
    if (honeypot) {
      setValues({ ...EMPTY })
      setStatus({ kind: 'success', via: 'supabase' })
      return
    }

    sending.current = true
    setStatus({ kind: 'sending' })
    const payload: ContactPayload = {
      fullName: values.fullName.trim(),
      email: values.email.trim(),
      subject: subjectLabel(values.subject),
      message: values.message.trim(),
      // Arriving from an "Enquire Now" link (prefilled message / pre-owned subject) makes this a website enquiry.
      source: (params.get('message') || params.get('subject') === 'pre-owned') ? 'website_enquiry' : 'contact_form',
    }
    try {
      const result = await submitContactMessage(payload)
      setValues({ ...EMPTY })
      setErrors({})
      setStatus({ kind: 'success', via: result.via })
    } catch {
      setStatus({ kind: 'error', text: 'Sorry, your message could not be sent. Please try again, or contact us on WhatsApp or by email.' })
    } finally {
      sending.current = false
    }
  }

  const isSending = status.kind === 'sending'
  const err = (f: Field) => (errors[f] ? `ct-err-${f}` : undefined)

  return (
    <section className="ct-form-card" aria-labelledby="ct-form-title">
      <h2 id="ct-form-title" className="ct-form-title">
        Send us a Message
      </h2>
      <p className="ct-section-desc">
        Have a question, request, or need support? Fill out the form below and we’ll get back to you as soon as possible.
      </p>

      <form className="ct-form" onSubmit={onSubmit} noValidate>
        <div className="ct-field">
          <label className="ct-sr" htmlFor="ct-name">
            Full Name
          </label>
          <div className="ct-input">
            <User size={20} aria-hidden="true" />
            <input
              id="ct-name"
              name="fullName"
              type="text"
              autoComplete="name"
              placeholder="Full Name"
              value={values.fullName}
              onChange={set('fullName')}
              onBlur={blur('fullName')}
              aria-required="true"
              aria-invalid={Boolean(errors.fullName)}
              aria-describedby={err('fullName')}
              disabled={isSending}
            />
          </div>
          {errors.fullName && (
            <p className="ct-error" id="ct-err-fullName">
              {errors.fullName}
            </p>
          )}
        </div>

        <div className="ct-field">
          <label className="ct-sr" htmlFor="ct-email">
            Email Address
          </label>
          <div className="ct-input">
            <Mail size={20} aria-hidden="true" />
            <input
              id="ct-email"
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="Email Address"
              value={values.email}
              onChange={set('email')}
              onBlur={blur('email')}
              aria-required="true"
              aria-invalid={Boolean(errors.email)}
              aria-describedby={err('email')}
              disabled={isSending}
            />
          </div>
          {errors.email && (
            <p className="ct-error" id="ct-err-email">
              {errors.email}
            </p>
          )}
        </div>

        <div className="ct-field">
          <label className="ct-sr" htmlFor="ct-subject">
            Subject
          </label>
          <div className="ct-input ct-input--select">
            <Tag size={20} aria-hidden="true" />
            <select
              id="ct-subject"
              name="subject"
              value={values.subject}
              onChange={set('subject')}
              onBlur={blur('subject')}
              aria-required="true"
              aria-invalid={Boolean(errors.subject)}
              aria-describedby={err('subject')}
              disabled={isSending}
              className={values.subject ? '' : 'is-placeholder'}
            >
              <option value="" disabled>
                Subject
              </option>
              {CONTACT_SUBJECTS.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.label}
                </option>
              ))}
            </select>
            <ChevronDown size={20} className="ct-select-chev" aria-hidden="true" />
          </div>
          {errors.subject && (
            <p className="ct-error" id="ct-err-subject">
              {errors.subject}
            </p>
          )}
        </div>

        <div className="ct-field">
          <label className="ct-sr" htmlFor="ct-message">
            Your Message
          </label>
          <div className="ct-input ct-input--area">
            <MessageSquare size={20} aria-hidden="true" />
            <textarea
              id="ct-message"
              name="message"
              rows={5}
              maxLength={MESSAGE_MAX + 200}
              placeholder="Your Message"
              value={values.message}
              onChange={set('message')}
              onBlur={blur('message')}
              aria-required="true"
              aria-invalid={Boolean(errors.message)}
              aria-describedby={err('message')}
              disabled={isSending}
            />
          </div>
          {errors.message && (
            <p className="ct-error" id="ct-err-message">
              {errors.message}
            </p>
          )}
        </div>

        {/* Honeypot: hidden from people and screen readers. */}
        <div className="ct-hp" aria-hidden="true">
          <label htmlFor="ct-website">Website</label>
          <input id="ct-website" name="website" type="text" tabIndex={-1} autoComplete="off" value={honeypot} onChange={(e) => setHoneypot(e.target.value)} />
        </div>

        <button type="submit" className="ct-btn ct-btn--submit" disabled={isSending} aria-busy={isSending}>
          {isSending ? <Loader2 size={18} className="ct-spin" aria-hidden="true" /> : <Send size={18} aria-hidden="true" />}
          {isSending ? 'Sending…' : 'Send Message'}
        </button>

        <div className="ct-status" role="status" aria-live="polite">
          {status.kind === 'success' && (
            <p className="ct-alert is-success">
              <CheckCircle2 size={20} aria-hidden="true" />
              <span>
                {status.via === 'email-app'
                  ? 'Your email app has opened with your message ready. Press Send there to finish. Thank you!'
                  : 'Thank you! Your message has been sent. We’ll get back to you as soon as possible.'}
              </span>
            </p>
          )}
          {status.kind === 'error' && (
            <p className="ct-alert is-error" role="alert">
              <AlertCircle size={20} aria-hidden="true" />
              <span>{status.text}</span>
            </p>
          )}
        </div>
      </form>
    </section>
  )
}
