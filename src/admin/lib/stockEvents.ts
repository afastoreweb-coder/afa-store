import { useCallback, useEffect, useState } from 'react'
import { getAlertCounts } from '../services/stockService'
import type { AlertCounts } from '../services/stockService'

export const STOCK_CHANGED_EVENT = 'afa:stock-changed'
const EVENT = STOCK_CHANGED_EVENT

/** Call after any stock change so the header bell, banners and dashboard refresh themselves. */
export const notifyStockChanged = () => window.dispatchEvent(new Event(EVENT))

/** Live count of active alerts from Supabase. `null` while loading or when it cannot be read (the bell then shows no indicator). */
export function useAlertCounts(): AlertCounts | null {
  const [counts, setCounts] = useState<AlertCounts | null>(null)
  const refresh = useCallback(() => { getAlertCounts().then(setCounts).catch(() => setCounts(null)) }, [])
  useEffect(() => {
    refresh()
    window.addEventListener(EVENT, refresh)
    const id = window.setInterval(refresh, 60_000)
    return () => { window.removeEventListener(EVENT, refresh); window.clearInterval(id) }
  }, [refresh])
  return counts
}
