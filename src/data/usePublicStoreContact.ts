import { useEffect, useState } from 'react'
import { fetchStoreContact } from './storeContact'
import type { ContactRow } from './storeContact'

/** Reads the same public store_settings record edited in the admin dashboard. */
export function usePublicStoreContact() {
  const [row, setRow] = useState<ContactRow | null>(null)
  useEffect(() => { let live = true; void fetchStoreContact().then(v => { if (live) setRow(v) }).catch(() => undefined); return () => { live = false } }, [])
  return row
}
