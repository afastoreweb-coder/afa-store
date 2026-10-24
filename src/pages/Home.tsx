import { useCallback, useEffect, useState } from 'react'
import { AnimatePresence } from 'framer-motion'
import HeroSection from '../components/HeroSection'
import PromoSection from '../components/PromoSection'
import IPhoneFoldSection from '../components/IPhoneFoldSection'
import WatchAirPodsSection from '../components/WatchAirPodsSection'
import MacIPadSection from '../components/MacIPadSection'
import { TrustStrip } from '../components/HomeSections'
import LogoAnimation from '../components/LogoAnimation'
import { hideBootCover, markWelcomed, wasWelcomed } from '../lib/welcome'

export default function Home() {
  // Welcome intro: plays as soon as the site opens (once per browser session).
  // It starts immediately - it does not wait for a Supabase login - so it always shows.
  const [showWelcome, setShowWelcome] = useState(() => !wasWelcomed())

  useEffect(() => {
    if (!showWelcome) hideBootCover()
  }, [showWelcome])

  const done = useCallback(() => {
    markWelcomed()
    setShowWelcome(false)
  }, [])

  return (
    <main>
      <HeroSection ready={!showWelcome} />
      <TrustStrip />
      <PromoSection />
      <IPhoneFoldSection />
      <WatchAirPodsSection />
      <MacIPadSection />
      <AnimatePresence>{showWelcome && <LogoAnimation onDone={done} />}</AnimatePresence>
    </main>
  )
}
