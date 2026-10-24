
import { useEffect, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import type { HeroPhone } from '../data/heroPhones'
import PhoneSlide from './PhoneSlide'

interface Props {
  phones: HeroPhone[]
  active: number
  onSelect: (index: number) => void
  onStep: (dir: 1 | -1) => void
  onTogglePause: () => void
  /** false while the welcome intro is showing; the row glides in when it becomes true. */
  ready?: boolean
}

export default function PhoneCarousel({
  phones,
  active,
  onSelect,
  onStep,
  onTogglePause,
  ready = true,
}: Props) {
  const reduced = useReducedMotion() ?? false
  const [dx, setDx] = useState(220)
  const stageRef = useRef<HTMLDivElement>(null)
  const [drag, setDrag] = useState(0)
  const [dragging, setDragging] = useState(false)
  const suppressClick = useRef(false)
  // Latest props for the window listeners below (they live longer than one render).
  const stepRef = useRef(onStep)
  stepRef.current = onStep
  const dxRef = useRef(dx)
  dxRef.current = dx
  const n = phones.length

  useEffect(() => {
    const el = stageRef.current
    if (!el) return

    const measure = () => {
      // Spacing follows the real rendered phone width (set by the CSS --w variable).
      const slide = el.querySelector<HTMLElement>('.phone-slide')
      const phoneW = slide ? slide.offsetWidth : el.clientHeight * 0.4

      setDx(phoneW * (window.innerWidth < 860 ? 0.95 : 1))
    }

    measure()

    const ro = new ResizeObserver(measure)
    ro.observe(el)

    return () => ro.disconnect()
  }, [])

  /** Press, drag, release: the row follows the finger, then snaps to the nearest phone (a quick flick also counts). */
  const beginDrag = (e: React.PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    const startX = e.clientX
    const startT = performance.now()
    let moved = false

    const move = (ev: PointerEvent) => {
      const d = ev.clientX - startX
      if (!moved && Math.abs(d) < 8) return // a tap is not a drag
      moved = true
      setDragging(true)
      const lim = dxRef.current * 1.1
      setDrag(Math.max(-lim, Math.min(lim, d)))
    }
    const finish = (ev: PointerEvent, cancelled: boolean) => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', cancel)
      if (!moved) return
      suppressClick.current = true // a mouse drag must not also count as a click on a phone
      window.setTimeout(() => { suppressClick.current = false }, 60)
      const d = ev.clientX - startX
      const v = d / Math.max(performance.now() - startT, 1)
      setDragging(false)
      setDrag(0)
      const far = Math.abs(d) > dxRef.current * 0.28
      const flick = Math.abs(v) > 0.5 && Math.abs(d) > 24
      if (!cancelled && (far || flick)) stepRef.current(d < 0 ? 1 : -1)
    }
    const up = (ev: PointerEvent) => finish(ev, false)
    const cancel = (ev: PointerEvent) => finish(ev, true)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', cancel)
  }

  const offsetOf = (i: number) => {
    if (n === 0) return 0

    let d = (((i - active) % n) + n) % n
    if (d > n / 2) d -= n
    return d
  }

  return (
    <motion.div
      ref={stageRef}
      className="stage"
      initial={reduced ? false : { opacity: 0, x: 48 }}
      animate={ready ? { opacity: 1, x: 0 } : { opacity: 0, x: 48 }}
      transition={{ duration: 1.1, delay: 0.25, ease: [0.22, 0.8, 0.2, 1] }}
      tabIndex={0}
      role="group"
      aria-roledescription="carousel"
      aria-label="Featured iPhones. Use the left and right arrow keys to browse."
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') onStep(-1)
        if (e.key === 'ArrowRight') onStep(1)
      }}
      onPointerDown={beginDrag}
      onClickCapture={(e) => {
        if (suppressClick.current) {
          e.preventDefault()
          e.stopPropagation()
        }
      }}
    >
      {phones.map((p, i) => (
        <PhoneSlide
          key={p.id}
          phone={p}
          index={i}
          offset={offsetOf(i)}
          dx={dx}
          reduced={reduced}
          drag={drag}
          dragging={dragging}
          onSelect={() => onSelect(i)}
          onTogglePause={onTogglePause}
        />
      ))}
    </motion.div>
  )
}
