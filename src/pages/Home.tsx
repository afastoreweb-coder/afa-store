
import { useCallback, useEffect, useState } from 'react'
import { AnimatePresence } from 'framer-motion'

import HeroSection from '../components/HeroSection'
import HomeAnnouncementMarquee from '../components/HomeAnnouncementMarquee'
import MacBookShowcase from '../components/MacBookShowcase'
import AppleProductsShowcase from '../components/AppleProductsShowcase'
import PreOwnedHomeSection from '../components/PreOwnedHomeSection'
import HappyCustomers from '../components/HappyCustomers'
import NewsletterSection from '../components/NewsletterSection'
import LogoAnimation from '../components/LogoAnimation'
import HomeTrustStrip from '../components/HomeTrustStrip'

import '../styles/home-responsive.css'
import { hideBootCover, markWelcomed, wasWelcomed } from '../lib/welcome'

export default function Home() {
  const [showWelcome, setShowWelcome] = useState(() => !wasWelcomed())

  useEffect(() => {
    if (!showWelcome) {
      hideBootCover()
    }
  }, [showWelcome])

  const done = useCallback(() => {
    markWelcomed()
    setShowWelcome(false)
  }, [])

  return (
    <main>
      {/* Main iPhone hero slider */}
      <HeroSection ready={!showWelcome} />

      {/* Announcement strip: top of the second section, directly under the hero */}
      <HomeAnnouncementMarquee />

      {/* MacBook poster showcase; posters are loaded independently from Supabase. */}
      <MacBookShowcase />

      {/* View all Apple products: category tiles + product carousel from the live catalogue */}
      <AppleProductsShowcase />

      {/* Pre-owned phones are read from the same Supabase repository as the dedicated catalogue. */}
      <PreOwnedHomeSection />

      {/* Trust strip (phones and tablets only) */}
      <HomeTrustStrip />

      {/* Customer posters are managed in Homepage Management and only published records render. */}
      <HappyCustomers />

      {/* Newsletter */}
      <NewsletterSection />

      {/* Welcome animation */}
      <AnimatePresence>
        {showWelcome && (
          <LogoAnimation onDone={done} />
        )}
      </AnimatePresence>
    </main>
  )
}
