import { Link } from 'react-router-dom'
import { ArrowUp, Mail, MapPin, Phone } from 'lucide-react'
import Logo from './Logo'
import MaskLine from './MaskLine'
import { useAuth } from '../context/AuthContext'
import { accountLinks, contactInfo, footerGroups, legalLinks, socialLinks, type SocialId } from '../data/footerConfig'
import './Footer.css'

const socialPaths: Record<SocialId, JSX.Element> = {
  instagram: (
    <>
      <rect x="3.5" y="3.5" width="17" height="17" rx="5" fill="none" stroke="currentColor" strokeWidth="1.9" />
      <circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="1.9" />
      <circle cx="17.2" cy="6.8" r="1.1" fill="currentColor" />
    </>
  ),
  facebook: (
    <path
      fill="currentColor"
      d="M13.5 21v-8h2.7l.4-3.2h-3.1V7.8c0-.9.3-1.5 1.6-1.5h1.7V3.4c-.3 0-1.3-.1-2.4-.1-2.4 0-4.1 1.5-4.1 4.2v2.3H7.5V13h2.8v8h3.2Z"
    />
  ),
  tiktok: (
    <path
      fill="currentColor"
      d="M16.6 5.8A4.3 4.3 0 0 1 15.5 3h-3.1v12.4a2.6 2.6 0 1 1-2.6-2.6c.3 0 .5 0 .8.1V9.7a5.7 5.7 0 1 0 4.9 5.7V9a7.3 7.3 0 0 0 4.3 1.4V7.3a4.3 4.3 0 0 1-3.2-1.5Z"
    />
  ),
  youtube: (
    <path
      fill="currentColor"
      fillRule="evenodd"
      d="M21.6 7.2a2.5 2.5 0 0 0-1.76-1.77C18.27 5 12 5 12 5s-6.27 0-7.84.43A2.5 2.5 0 0 0 2.4 7.2C2 8.78 2 12 2 12s0 3.22.4 4.8a2.5 2.5 0 0 0 1.76 1.77C5.73 19 12 19 12 19s6.27 0 7.84-.43a2.5 2.5 0 0 0 1.76-1.77C22 15.22 22 12 22 12s0-3.22-.4-4.8ZM10 15V9l5.2 3L10 15Z"
    />
  ),
}

function SocialIcon({ id }: { id: SocialId }) {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">
      {socialPaths[id]}
    </svg>
  )
}

function backToTop() {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' })
}

/** Global site footer. Rendered once, by the shared Layout in App.tsx. */
export default function Footer() {
  const { user, signOut } = useAuth()
  const { location, email, phone } = contactInfo
  const hasContact = Boolean(location || email || phone)

  return (
    <footer className="site-footer">
      <div className="footer-panel">
        <div className="footer-grid">
          <div className="footer-brand">
            <Logo />
            <p className="footer-blurb">Premium iPhones, MacBooks and accessories in Sri Lanka.</p>
            <ul className="footer-socials" aria-label="Social media">
              {socialLinks.map(({ id, label, url }) => (
                <li key={id}>
                  {url ? (
                    <a className="footer-social" href={url} target="_blank" rel="noopener noreferrer" aria-label={`${label} (opens in a new tab)`}>
                      <SocialIcon id={id} />
                    </a>
                  ) : (
                    <span className="footer-social is-unset" role="img" aria-label={`${label} (link not set up yet)`}>
                      <SocialIcon id={id} />
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>

          {footerGroups.map((group, gi) => (
            <nav key={group.title} className={`footer-col footer-col--${group.title.toLowerCase()}`} aria-labelledby={`footer-${group.title}`}>
              <h2 className="footer-title" id={`footer-${group.title}`}>
                <MaskLine delay={gi * 0.08}>{group.title}</MaskLine>
              </h2>
              <ul>
                {group.links.map((l) => (
                  <li key={l.to}>
                    <Link to={l.to}>{l.label}</Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}

          <nav className="footer-col footer-col--account" aria-labelledby="footer-Account">
            <h2 className="footer-title" id="footer-Account">
              <MaskLine delay={footerGroups.length * 0.08}>Account</MaskLine>
            </h2>
            <ul>
              {user ? (
                <li>
                  <button type="button" className="footer-linkbtn" onClick={signOut}>
                    Log Out
                  </button>
                </li>
              ) : (
                accountLinks.map((l) => (
                  <li key={l.to}>
                    <Link to={l.to}>{l.label}</Link>
                  </li>
                ))
              )}
            </ul>
          </nav>

          {hasContact && (
            <address className="footer-col footer-contact">
              {location && (
                <p>
                  <MapPin size={20} aria-hidden="true" />
                  <span>{location}</span>
                </p>
              )}
              {email && (
                <p>
                  <Mail size={20} aria-hidden="true" />
                  <a href={`mailto:${email}`}>{email}</a>
                </p>
              )}
              {phone && (
                <p>
                  <Phone size={20} aria-hidden="true" />
                  <a href={`tel:${phone.replace(/[^\d+]/g, '')}`}>{phone}</a>
                </p>
              )}
            </address>
          )}
        </div>

        <div className="footer-bottom">
          <p className="footer-copy">© {new Date().getFullYear()} AFA iPhone Store. All rights reserved.</p>
          {legalLinks.length > 0 && (
            <ul className="footer-legal" aria-label="Legal">
              {legalLinks.map((l) => (
                <li key={l.to}>
                  <Link to={l.to}>{l.label}</Link>
                </li>
              ))}
            </ul>
          )}
          <button type="button" className="footer-top" onClick={backToTop}>
            <span className="footer-top-icon">
              <ArrowUp size={20} aria-hidden="true" />
            </span>
            Back to Top
          </button>
        </div>
      </div>
    </footer>
  )
}
