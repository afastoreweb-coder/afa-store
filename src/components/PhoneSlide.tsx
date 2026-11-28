
import { useState, type CSSProperties } from 'react'
import { motion } from 'framer-motion'
import type { HeroPhone } from '../data/heroPhones'
import { getRenderUrl } from '../lib/supabase'

interface Props {
  phone: HeroPhone
  index: number
  offset: number
  dx: number
  reduced: boolean
  drag: number
  dragging: boolean
  onSelect: () => void
  onTogglePause: () => void
}

function PhoneArt({ phone }: { phone: HeroPhone }) {
  const lenses =
    phone.camera === 'triple'
      ? 3
      : phone.camera === 'single' || phone.camera === 'bar'
        ? 1
        : 2

  return (
    <div
      className="phone-body"
      style={{ '--c': phone.color } as CSSProperties}
    >
      <div className="phone-screen">
        <span>9:41</span>
      </div>

      <div className={`phone-cam ${phone.camera}`}>
        {Array.from({ length: lenses }, (_, i) => (
          <b key={i} />
        ))}
      </div>

      <div className="phone-shine" />
    </div>
  )
}

export default function PhoneSlide({
  phone,
  index,
  offset,
  dx,
  reduced,
  drag,
  dragging,
  onSelect,
  onTogglePause,
}: Props) {
  const [failed, setFailed] = useState(false)
  const [loaded, setLoaded] = useState(false)

  const url = getRenderUrl(phone.image)
  const abs = Math.abs(offset)
  const center = offset === 0

  const fo = offset + (dx ? drag / dx : 0)
  const af = Math.abs(fo)

  const lerp = (a: number, b: number, t: number) =>
    a + (b - a) * Math.min(Math.max(t, 0), 1)

  // Carousel position scaling
  const scale =
    af < 1
      ? lerp(1, 0.72, af)
      : lerp(0.72, 0.58, af - 1)

  // Individual image scaling to compensate for transparent padding
  const imageScale = phone.imageScale ?? 1

  const opacity =
    af < 1
      ? lerp(1, 0.65, af)
      : lerp(0.65, 0.25, af - 1)

  const bright = lerp(1, 0.55, af)
  const sat = lerp(1, 0.8, af)

  const handleClick = () => {
    if (center) {
      onTogglePause()
    } else {
      onSelect()
    }
  }

  return (
    <motion.button
      type="button"
      className={`phone-slide${center ? ' is-center' : ''}`}
      aria-label={
        center
          ? `${phone.name}. Click to pause or resume automatic sliding`
          : `Show ${phone.name}`
      }
      aria-hidden={!center}
      aria-pressed={center}
      tabIndex={center ? 0 : -1}
      onClick={handleClick}
      initial={false}
      animate={{
        x: fo * dx,
        z: af < 1 ? lerp(100, -170, af) : -af * 170,
        rotateY: -fo * 26,
        rotateZ: af < 1 ? lerp(-3, -9, af) : -9,
        scale,
        opacity,
        filter: `brightness(${bright}) saturate(${sat})`,
      }}
      transition={
        reduced || dragging
          ? { duration: 0 }
          : {
              default: {
                type: 'spring',
                stiffness: 150,
                damping: 22,
                mass: 0.9,
              },
              opacity: {
                duration: 0.6,
                ease: [0.22, 0.8, 0.2, 1],
              },
              filter: {
                duration: 0.6,
                ease: [0.22, 0.8, 0.2, 1],
              },
            }
      }
      style={{ zIndex: 10 - abs }}
    >
      <div
        className="phone-float"
        style={{ animationDelay: `${-index * 1.2}s` }}
      >
        {url && !failed ? (
          <>
            {!loaded && <div className="phone-skeleton" />}

            <img
              src={url}
              alt={phone.name}
              loading={index === 0 ? 'eager' : 'lazy'}
              decoding="async"
              onLoad={() => setLoaded(true)}
              onError={() => setFailed(true)}
              style={{
                transform: `scale(${imageScale})`,
              }}
            />
          </>
        ) : (
          <PhoneArt phone={phone} />
        )}
      </div>
    </motion.button>
  )
}
