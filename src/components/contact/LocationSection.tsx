import { ExternalLink, MapPin, Store } from 'lucide-react'
import { BUSINESS } from '../../data/contactDetails'
import { usePublicStoreContact } from '../../data/usePublicStoreContact'

function FallbackMap() {
  return (
    <svg className="ct-map-svg" viewBox="0 0 800 420" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <rect width="800" height="420" className="ct-map-land" />
      <path d="M60 300 Q120 250 210 270 L250 360 L90 392 Z" className="ct-map-park" />
      <path d="M560 40 Q650 10 740 60 Q760 120 690 150 Q600 160 565 110 Z" className="ct-map-water" />
      <g className="ct-map-block">
        <rect x="40" y="40" width="130" height="80" rx="6" />
        <rect x="200" y="40" width="150" height="80" rx="6" />
        <rect x="380" y="40" width="140" height="80" rx="6" />
        <rect x="40" y="150" width="130" height="90" rx="6" />
        <rect x="200" y="150" width="150" height="90" rx="6" />
        <rect x="420" y="190" width="150" height="70" rx="6" />
        <rect x="600" y="190" width="150" height="70" rx="6" />
        <rect x="290" y="300" width="130" height="90" rx="6" />
        <rect x="450" y="300" width="140" height="90" rx="6" />
        <rect x="620" y="300" width="130" height="90" rx="6" />
      </g>
      <g className="ct-map-road" fill="none" strokeLinecap="round">
        <path d="M0 135 H800" strokeWidth="16" />
        <path d="M0 275 H800" strokeWidth="12" />
        <path d="M185 0 V420" strokeWidth="12" />
        <path d="M365 0 V420" strokeWidth="16" />
        <path d="M585 160 V420" strokeWidth="10" />
        <path d="M0 400 L330 280 L800 90" strokeWidth="8" />
      </g>
      <g transform="translate(400 236)">
        <ellipse cx="0" cy="62" rx="22" ry="7" className="ct-map-shadow" />
        <circle cx="0" cy="0" r="46" className="ct-map-pulse" />
        <path d="M0 62 C-26 28 -38 14 -38 -8 A38 38 0 1 1 38 -8 C38 14 26 28 0 62 Z" className="ct-map-pin" />
        <circle cx="0" cy="-8" r="14" className="ct-map-pin-dot" />
      </g>
    </svg>
  )
}

export default function LocationSection() {
  const settings = usePublicStoreContact()
  const address = settings?.store_address || BUSINESS.address
  const maps = settings?.google_maps_url || BUSINESS.mapsUrl
  const embedUrl = `https://maps.google.com/maps?q=${encodeURIComponent(`${BUSINESS.name}, ${address}`)}&z=16&output=embed`
  if (settings && !settings.show_store_location) return null
  return (
    <section className="ct-location" aria-labelledby="ct-map-title">
      <div className="ct-location-info">
        <div className="ct-location-head">
          <span className="ct-location-pin" aria-hidden="true">
            <MapPin size={30} fill="currentColor" fillOpacity={0.9} stroke="var(--ct-icon-cut)" />
          </span>
          <h2 id="ct-map-title" className="ct-section-title">
            Find Us on the <span className="ct-gold">Map</span>
          </h2>
        </div>
        <p className="ct-section-desc">Visit AFA Store in the heart of Kandy, Sri Lanka.</p>

        <div className="ct-place">
          <div className="ct-place-row">
            <span className="ct-place-icon" aria-hidden="true">
              <Store size={30} />
            </span>
            <div>
              <h3 className="ct-place-name">{BUSINESS.name}</h3>
              <address className="ct-place-address">
                {address}
              </address>
            </div>
          </div>
          <a className="ct-btn-outline" href={maps} target="_blank" rel="noopener noreferrer">
            Open in Google Maps
            <ExternalLink size={18} aria-hidden="true" />
            <span className="ct-sr"> (opens in a new tab)</span>
          </a>
        </div>
      </div>

      <div className="ct-map">
        <FallbackMap />
        <iframe
          className="ct-map-frame"
          title={`Google Map showing ${BUSINESS.name}, ${BUSINESS.address}`}
          src={embedUrl}
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          allowFullScreen
        />
      </div>
    </section>
  )
}
