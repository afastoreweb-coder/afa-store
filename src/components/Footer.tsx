import { Link } from 'react-router-dom'
import { ChevronRight, Mail, MapPin, Phone } from 'lucide-react'
import MaskLine from './MaskLine'
import SocialIcon from './SocialIcon'
import { EMBLEM_96, EMBLEM_192 } from './Logo'
import { contactInfo, footerGroups, legalLinks, socialLinks } from '../data/footerConfig'
import './Footer.css'

/** Global site footer. Rendered once, by the shared Layout in App.tsx. Content lives in data/footerConfig.ts. */
export default function Footer() {
  const { location, email, phone, phoneTel, mapsUrl } = contactInfo

  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <div className="footer-grid">
          <div className="footer-brand">
            <Link to="/" className="footer-logo" aria-label="AFA Store home">
              <img src={EMBLEM_96} srcSet={`${EMBLEM_96} 1x, ${EMBLEM_192} 2x`} width={96} height={90} alt="" decoding="async" draggable={false} />
              <span>AFA STORE</span>
            </Link>
            <p className="footer-blurb">
              Your trusted destination for Apple products in Sri Lanka. Discover premium Apple devices, brand-new products, and carefully selected
              pre-owned devices with dedicated customer support.
            </p>
            <ul className="footer-socials" aria-label="Social media">
              {socialLinks.map(({ id, label, url }) => (
                <li key={id}>
                  <a className="footer-social" href={url} target="_blank" rel="noopener noreferrer" aria-label={`${label} (opens in a new tab)`}>
                    <SocialIcon id={id} size={26} />
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {footerGroups.map((group, gi) => (
            <nav key={group.id} className={`footer-col footer-col--${group.id}`} aria-labelledby={`footer-${group.id}`}>
              <h2 className="footer-title" id={`footer-${group.id}`}>
                <MaskLine delay={gi * 0.08}>{group.title}</MaskLine>
              </h2>
              <ul>
                {group.links.map((l) => (
                  <li key={`${l.label}-${l.to}`}>
                    <Link to={l.to}>
                      {l.label}
                      <ChevronRight size={16} aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}

          <div className="footer-col footer-contact">
            <h2 className="footer-title">
              <MaskLine delay={footerGroups.length * 0.08}>Contact Information</MaskLine>
            </h2>
            <address>
              <p>
                <Phone size={22} fill="currentColor" aria-hidden="true" />
                <a href={`tel:${phoneTel}`}>{phone}</a>
              </p>
              <p>
                <Mail size={22} aria-hidden="true" />
                <a href={`mailto:${email}`}>{email}</a>
              </p>
              <p>
                <MapPin size={22} fill="currentColor" fillOpacity={0.9} stroke="var(--bg)" aria-hidden="true" />
                <a href={mapsUrl} target="_blank" rel="noopener noreferrer" aria-label={`${location} Opens Google Maps in a new tab.`}>
                  {location}
                </a>
              </p>
            </address>
          </div>
        </div>

        <div className="footer-bottom">
          <p className="footer-copy">Copyright © {new Date().getFullYear()} AFA Store. All rights reserved.</p>
          <ul className="footer-legal" aria-label="Legal">
            {legalLinks.map((l) => (
              <li key={l.to}>
                <Link to={l.to}>{l.label}</Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </footer>
  )
}
