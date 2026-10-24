import { Link } from 'react-router-dom'
import { MessageCircle } from 'lucide-react'
import MaskLine from '../components/MaskLine'
import { contactInfo } from '../data/footerConfig'
import { whatsappNumber } from '../lib/whatsapp'

/**
 * Contact Us. Shows only details configured in .env (see footerConfig.ts); nothing is invented.
 * Without a configured WhatsApp number or contact details, the page says so instead of showing fake ones.
 */
export default function Contact() {
  const { location, email, phone } = contactInfo
  const hasDetails = Boolean(location || email || phone || whatsappNumber)
  const message = encodeURIComponent('Hi AFA iPhone Store! I have a question.')

  return (
    <main className="page-center">
      <h1>
        <MaskLine>Contact Us</MaskLine>
      </h1>
      <p className="desc">Questions before or after a purchase? Get in touch with AFA iPhone Store.</p>

      {hasDetails ? (
        <ul className="contact-list" style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 8 }}>
          {location && <li>{location}</li>}
          {phone && (
            <li>
              <a href={`tel:${phone.replace(/[^\d+]/g, '')}`}>{phone}</a>
            </li>
          )}
          {email && (
            <li>
              <a href={`mailto:${email}`}>{email}</a>
            </li>
          )}
        </ul>
      ) : (
        <p className="desc">Contact details will be added soon.</p>
      )}

      <div className="hero-actions">
        {whatsappNumber && (
          <a className="primary-btn" href={`https://wa.me/${whatsappNumber}?text=${message}`} target="_blank" rel="noopener noreferrer">
            <MessageCircle size={18} aria-hidden="true" /> Chat on WhatsApp
          </a>
        )}
        <Link to="/iphones" className="secondary-btn">
          Browse iPhones
        </Link>
      </div>
    </main>
  )
}
