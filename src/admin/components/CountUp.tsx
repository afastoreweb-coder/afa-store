import { useEffect, useRef, useState } from 'react'

const NUM = /^(\D*?)(\d[\d,]*(?:\.\d+)?)(.*)$/
const reduced = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/**
 * Shows a formatted value such as "LKR 285,000", "126" or "+4 this month" and counts the number up from 0 the first time it
 * appears (and from the old number when it changes). Text with no number ("—") is shown as it is. The final text is always
 * exactly `value`, so nothing about the data changes.
 */
export default function CountUp({ value, duration = 1200 }: { value: string; duration?: number }) {
  // Start from 0 on the very first paint so the full number never flashes before the count begins.
  const [text, setText] = useState(() => {
    const m = NUM.exec(value)
    if (!m || reduced()) return value
    return `${m[1]}${m[2].includes(',') ? '0' : (0).toFixed(m[2].includes('.') ? m[2].split('.')[1].length : 0)}${m[3]}`
  })
  const from = useRef(0)

  useEffect(() => {
    const m = NUM.exec(value)
    if (!m || reduced()) { setText(value); return }
    const [, pre, digits, post] = m
    const target = Number(digits.replace(/,/g, ''))
    const decimals = digits.includes('.') ? digits.split('.')[1].length : 0
    const grouped = digits.includes(',')
    const start = from.current
    const t0 = performance.now()
    let raf = 0
    const fmt = (n: number) => (grouped ? n.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) : n.toFixed(decimals))
    const tick = (t: number) => {
      const k = Math.min(1, (t - t0) / duration)
      const e = 1 - Math.pow(1 - k, 4)
      setText(k < 1 ? `${pre}${fmt(start + (target - start) * e)}${post}` : value)
      if (k < 1) raf = requestAnimationFrame(tick)
      else from.current = target
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [value, duration])

  return <>{text}</>
}
