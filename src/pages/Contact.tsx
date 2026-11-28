import { useEffect } from 'react'
import ContactHero from '../components/contact/ContactHero'
import ContactInfoCards from '../components/contact/ContactInfoCards'
import FollowUs from '../components/contact/FollowUs'
import ContactForm from '../components/contact/ContactForm'
import LocationSection from '../components/contact/LocationSection'
import './Contact.css'

/** Contact Us. Details come from src/data/contactDetails.ts; the form submits through src/lib/contactService.ts. */
export default function Contact() {
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])

  return (
    <main className="ct-page">
      <ContactHero />
      <div className="ct-shell">
        <div className="ct-grid">
          <div className="ct-left">
            <ContactInfoCards />
            <FollowUs />
          </div>
          <ContactForm />
        </div>
        <LocationSection />
      </div>
    </main>
  )
}
