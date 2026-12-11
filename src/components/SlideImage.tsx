import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import './SlideImage.css'

/** Matches the CSS animation length in SlideImage.css (keep the two in sync). */
const DURATION = 420

interface Layer {
  src: string
  alt: string
}

interface Props {
  /** Image of the selected colour. null/undefined keeps whatever picture is already showing. */
  src: string | null | undefined
  alt: string
  /** Position of the selected colour in the swatch list; decides which way the picture slides. */
  index: number
  /** The existing image class (ip-img / pd-img), so sizing and look stay exactly as before. */
  className: string
  /** When this changes (a different product), the picture is swapped instantly instead of sliding. */
  groupKey?: string
  loading?: 'eager' | 'lazy'
  /** Called when a picture fails to load, so the parent can stop offering it. */
  onBroken?: (src: string) => void
  /** Shown only while there is no usable picture at all. */
  fallback?: ReactNode
}

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/**
 * Product picture that slides horizontally when the selected colour changes: the old picture slides and fades out
 * one way while the new one slides and fades in from the other. Clicks during a transition are never lost and never
 * overlap: the newest choice is applied as soon as the running transition ends. A picture is preloaded before the
 * slide starts, and a colour without a (working) picture keeps the current one on screen.
 */
export default function SlideImage({ src, alt, index, className, groupKey, loading, onBroken, fallback }: Props) {
  const [current, setCurrent] = useState<Layer | null>(src ? { src, alt } : null)
  const [outgoing, setOutgoing] = useState<Layer | null>(null)
  const [dir, setDir] = useState<1 | -1>(1)
  const [entered, setEntered] = useState(false)

  const latest = useRef({ src: src ?? null, alt, index })
  const shown = useRef<{ src: string | null; index: number }>({ src: src ?? null, index })
  const busy = useRef(false)
  const timer = useRef<number | undefined>(undefined)
  const alive = useRef(true)
  const prevGroup = useRef(groupKey)
  const onBrokenRef = useRef(onBroken)

  const run = useCallback(function run() {
    if (busy.current || !alive.current) return
    const target = latest.current
    if (!target.src) return
    if (target.src === shown.current.src) {
      shown.current.index = target.index
      return
    }
    // Nothing on screen yet, or the visitor prefers no motion: swap straight away.
    if (!shown.current.src || prefersReducedMotion()) {
      shown.current = { src: target.src, index: target.index }
      setEntered(false)
      setOutgoing(null)
      setCurrent({ src: target.src, alt: target.alt })
      return
    }

    busy.current = true
    const probe = new Image()
    const settle = (ok: boolean) => {
      if (!alive.current) return
      busy.current = false
      if (!ok) onBrokenRef.current?.(target.src as string)
      if (latest.current.src !== target.src) {
        run() // the visitor already picked something else: go there instead
        return
      }
      if (!ok) return // keep the current picture

      const from = shown.current
      shown.current = { src: target.src as string, index: target.index }
      busy.current = true
      setDir(target.index >= from.index ? 1 : -1)
      setOutgoing({ src: from.src as string, alt: '' })
      setCurrent({ src: target.src as string, alt: target.alt })
      setEntered(true)
      timer.current = window.setTimeout(() => {
        busy.current = false
        setOutgoing(null)
        run() // apply any choice made during the slide
      }, DURATION + 40)
    }
    probe.onload = () => settle(true)
    probe.onerror = () => settle(false)
    probe.src = target.src
  }, [])

  useEffect(() => {
    onBrokenRef.current = onBroken
  })

  useEffect(() => {
    alive.current = true
    latest.current = { src: src ?? null, alt, index }
    if (prevGroup.current !== groupKey) {
      // A different product: reset without animating.
      prevGroup.current = groupKey
      window.clearTimeout(timer.current)
      busy.current = false
      shown.current = { src: src ?? null, index }
      setOutgoing(null)
      setEntered(false)
      setCurrent(src ? { src, alt } : null)
    } else {
      run()
    }
  }, [src, alt, index, groupKey, run])

  useEffect(
    () => () => {
      alive.current = false
      window.clearTimeout(timer.current)
    },
    [],
  )

  if (!current) return <>{fallback}</>

  return (
    <div className="slide-stage" style={{ ['--slide-dir' as string]: dir } as CSSProperties}>
      {outgoing && (
        <img
          key={`out-${outgoing.src}`}
          className={`${className} slide-img is-out`}
          src={outgoing.src}
          alt=""
          aria-hidden="true"
          draggable={false}
        />
      )}
      <img
        key={current.src}
        className={`${className} slide-img${entered ? ' is-in' : ''}`}
        src={current.src}
        alt={current.src === src ? alt : current.alt}
        loading={loading}
        decoding="async"
        draggable={false}
        onError={() => {
          const bad = current.src
          shown.current = { src: null, index: shown.current.index }
          setCurrent(null)
          onBrokenRef.current?.(bad)
        }}
      />
    </div>
  )
}
