import MaskLine from '../MaskLine'

export default function ContactHero() {
  return (
    <section className="ct-hero" aria-labelledby="ct-title">
      <div className="ct-hero-glow" aria-hidden="true" />
      <div className="ct-hero-arc" aria-hidden="true" />
      <div className="ct-hero-copy">
        <h1 id="ct-title" className="ct-title">
          <MaskLine>
            Contact <span className="ct-gold">Us</span>
          </MaskLine>
        </h1>
        <p className="ct-lead">
          Get in touch with AFA Store. We’re here to help you with products, orders, and any questions you may have.
        </p>
      </div>
    </section>
  )
}
