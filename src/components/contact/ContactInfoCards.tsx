import { useCallback, useEffect, useRef, useState } from 'react'
import { Check, Clock, Copy, Mail, MapPin, Navigation, Phone } from 'lucide-react'
import WhatsAppLogo from '../WhatsAppLogo'
import { BUSINESS } from '../../data/contactDetails'
import { usePublicStoreContact, } from '../../data/usePublicStoreContact'
import { parseSlNumber, whatsappLink } from '../../data/storeContact'

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    /* fall through to the legacy path */
  }
  try {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.setAttribute('readonly', '')
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(ta)
    return ok
  } catch {
    return false
  }
}

/** The four contact rows (call/WhatsApp, email, visit, hours) plus the copy-email toast. */
export default function ContactInfoCards() {
  const settings = usePublicStoreContact()
  const phone = settings?.contact_phone || BUSINESS.phoneDisplay
  const phoneTel = phone.replace(/[^+\d]/g, '')
  const email = settings?.business_email || BUSINESS.email
  const address = settings?.store_address || BUSINESS.address
  const waDigits = parseSlNumber(settings?.whatsapp_number) || (settings ? '' : BUSINESS.whatsappNumber.slice(2))
  const wa = settings?.whatsapp_enabled === false ? null : (settings ? whatsappLink(waDigits, settings.whatsapp_message) : BUSINESS.whatsappUrl)
  const hours = settings?.business_hours ? Object.entries(settings.business_hours).filter(([,v])=>v.enabled).map(([day,v])=>({day,time:`${v.open} – ${v.close}`})) : BUSINESS.hours
  const [toast, setToast] = useState<{ text: string; ok: boolean } | null>(null)
  const [copied, setCopied] = useState(false)
  const timer = useRef<number>()

  useEffect(() => () => window.clearTimeout(timer.current), [])

  const copyEmail = useCallback(async () => {
    const ok = await copyText(email)
    setCopied(ok)
    setToast(ok ? { text: 'Email address copied to clipboard', ok: true } : { text: 'Could not copy. Please copy it manually.', ok: false })
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      setToast(null)
      setCopied(false)
    }, 2600)
  }, [email])

  return (
    <>
      <ul className="ct-cards" aria-label="Contact information">
        {settings?.show_contact_info !== false && <>\n        <li className="ct-card">
          <span className="ct-card-icon" aria-hidden="true">
            <Phone size={26} fill="currentColor" />
          </span>
          <div className="ct-card-body">
            <h2 className="ct-card-title">Call or WhatsApp</h2>
            <a className="ct-card-text ct-card-link" href={`tel:${phoneTel}`}>
              {phone}
            </a>
          </div>
          <a className="ct-card-action" href={wa || undefined} target="_blank" rel="noopener noreferrer" aria-label="Chat on WhatsApp (opens in a new tab)" title="Chat on WhatsApp">
            <WhatsAppLogo />
          </a>
        </li>

        <li className="ct-card">
          <span className="ct-card-icon" aria-hidden="true">
            <Mail size={26} />
          </span>
          <div className="ct-card-body">
            <h2 className="ct-card-title">Email Us</h2>
            <a className="ct-card-text ct-card-link" href={`mailto:${email}`}>
              {email}
            </a>
          </div>
          <button type="button" className="ct-card-action" onClick={copyEmail} aria-label="Copy email address" title="Copy email address">
            {copied ? <Check size={22} aria-hidden="true" /> : <Copy size={22} aria-hidden="true" />}
          </button>
        </li>

        <li className="ct-card">
          <span className="ct-card-icon" aria-hidden="true">
            <MapPin size={26} fill="currentColor" fillOpacity={0.9} stroke="var(--ct-icon-cut)" />
          </span>
          <div className="ct-card-body">
            <h2 className="ct-card-title">Visit Our Store</h2>
            <address className="ct-card-text">
              {address}
            </address>
          </div>
          <a className="ct-card-action" href={settings?.google_maps_url || BUSINESS.mapsUrl} target="_blank" rel="noopener noreferrer" aria-label="Get directions on Google Maps (opens in a new tab)" title="Get directions">
            <Navigation size={22} aria-hidden="true" />
          </a>
        </li>

        </>}\n        <li className="ct-card">
          <span className="ct-card-icon" aria-hidden="true">
            <Clock size={26} />
          </span>
          <div className="ct-card-body">
            <h2 className="ct-card-title">Opening Hours</h2>
            {hours.map((h) => (
              <p key={h.day} className="ct-card-text">
                {h.day} : {h.time}
              </p>
            ))}
          </div>
        </li>
      </ul>

      <div className="ct-toast-region" role="status" aria-live="polite">
        {toast && (
          <div className={`ct-toast${toast.ok ? '' : ' is-error'}`}>
            {toast.ok ? <Check size={18} aria-hidden="true" /> : <Copy size={18} aria-hidden="true" />}
            {toast.text}
          </div>
        )}
      </div>
    </>
  )
}
