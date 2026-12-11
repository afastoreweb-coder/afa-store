import { useEffect } from 'react'

const SELECTOR = '.ip-heart, .po-heart, .po-round, .pd-save'

/**
 * Plays the heart burst + heartbeat only when the person SAVES something (not on page load,
 * not when they remove it). Call it once, in Layout. No changes needed in the heart components.
 */
export function useHeartBurst() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const timers = new Set<number>()

    const onClick = (e: MouseEvent) => {
      const btn = (e.target as Element | null)?.closest<HTMLElement>(SELECTOR)
      if (!btn) return
      const t = window.setTimeout(() => {
        timers.delete(t)
        if (!btn.isConnected || !btn.classList.contains('is-saved')) return
        btn.classList.remove('is-bursting')
        void btn.offsetWidth // restart the animation if clicked quickly
        btn.classList.add('is-bursting')
        const end = window.setTimeout(() => {
          timers.delete(end)
          btn.classList.remove('is-bursting')
        }, 800)
        timers.add(end)
      }, 40)
      timers.add(t)
    }

    document.addEventListener('click', onClick, true)
    return () => {
      document.removeEventListener('click', onClick, true)
      timers.forEach((id) => window.clearTimeout(id))
    }
  }, [])
}
