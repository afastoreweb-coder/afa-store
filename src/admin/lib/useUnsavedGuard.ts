import { useEffect, useState } from 'react'
import type { Dispatch, SetStateAction } from 'react'

/**
 * Unsaved-changes protection for settings pages. While `dirty` is true:
 *  - reloading or closing the tab triggers the browser's own warning;
 *  - clicking any in-app link (sidebar, breadcrumb, header) is intercepted and its target is returned as `leaveTo`,
 *    so the page can show a confirmation dialog and call navigate(leaveTo) if the user chooses to leave.
 * The browser Back button is not intercepted.
 */
export function useUnsavedGuard(dirty: boolean): [string | null, Dispatch<SetStateAction<string | null>>] {
  const [leaveTo, setLeaveTo] = useState<string | null>(null)
  useEffect(() => {
    if (!dirty) return
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null
      if (!a || a.target === '_blank' || a.hasAttribute('download')) return
      const url = new URL(a.href, window.location.href)
      if (url.origin !== window.location.origin) return
      if (url.pathname + url.search === window.location.pathname + window.location.search) return
      e.preventDefault(); e.stopPropagation()
      setLeaveTo(url.pathname + url.search + url.hash)
    }
    const onUnload = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = '' }
    document.addEventListener('click', onClick, true)
    window.addEventListener('beforeunload', onUnload)
    return () => { document.removeEventListener('click', onClick, true); window.removeEventListener('beforeunload', onUnload) }
  }, [dirty])
  return [leaveTo, setLeaveTo]
}
