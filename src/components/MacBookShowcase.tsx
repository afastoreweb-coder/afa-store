import MacBookPosterCarousel from './MacBookPosterCarousel'
import './MacBookShowcase.css'

/**
 * Laptop only: frame artwork + the screen viewport.
 * Owns geometry (where the display is). Knows nothing about Supabase or poster data;
 * the poster carousel is dropped into the screen slot and fills it.
 *
 * Frame artwork: /showcase/macbook-frame.webp (1673 x 840, screen painted out to pure black).
 */
export default function MacBookShowcase() {
  return (
    <section className="macbook-showcase" aria-label="MacBook Pro promotional showcase">
      <div className="macbook-showcase__stage">
        {/* Layer 1: laptop + golden arcs. Never stretched: the stage has the same 1673:840 ratio. */}
        <img
          className="macbook-showcase__frame"
          src="/showcase/macbook-frame.webp"
          alt=""
          width={1673}
          height={840}
          decoding="async"
          draggable={false}
          onError={(e) => { e.currentTarget.style.display = 'none' }}
        />

        {/* Layer 2: the display. Absolute, clipped, rounded. Posters can never leave this box. */}
        <div className="macbook-showcase__screen">
          <MacBookPosterCarousel />
        </div>
      </div>
    </section>
  )
}
