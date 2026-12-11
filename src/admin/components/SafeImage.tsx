import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'

/**
 * An <img> that never shows the browser's broken-image icon: when the file is missing or fails to load, `fallback`
 * (the existing placeholder icon for that spot) is shown instead. Resets when `src` changes.
 */
export default function SafeImage({ src, fallback, loading = 'lazy', style }: { src?: string | null; fallback: ReactNode; loading?: 'lazy' | 'eager'; style?: React.CSSProperties }) {
  const [failed, setFailed] = useState<string | null>(null)
  useEffect(() => { setFailed(null) }, [src])
  if (!src || failed === src) return <>{fallback}</>
  return <img src={src} alt="" loading={loading} style={style} onError={() => setFailed(src)} />
}
