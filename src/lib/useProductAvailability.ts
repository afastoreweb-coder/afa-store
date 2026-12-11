import { useEffect, useState } from 'react'
import { DATA_MODE } from '../config/dataMode'
import { getSupabase } from './supabase'

/**
 * Live availability for one brand-new product, read from the existing `product_variants` table
 * (`stock_quantity` and `is_available`, the same fields the admin Products and Stock pages edit).
 * Nothing new is stored. A variant counts as available only when it is not switched off AND has stock above zero.
 *
 * Status:
 *  - 'checking'  first load in progress (never shown as In Stock)
 *  - 'unknown'   no live data (local data mode, no Supabase, or the request failed) - the page keeps its neutral text
 *  - 'in_stock' / 'out_of_stock'
 */
export type Availability = 'checking' | 'unknown' | 'in_stock' | 'out_of_stock'

interface VariantRow { color_id: string | null; colour_name: string | null; stock_quantity: number | null; is_available: boolean | null }
interface ColourRow { id: string; color_name: string }

const REFRESH_MS = 30_000
const norm = (s: string | null | undefined) => (s ?? '').trim().toLowerCase()
const live = (v: VariantRow) => v.is_available !== false && Number(v.stock_quantity ?? 0) > 0

/** Availability of the chosen colour. Variants tied to other colours are ignored; if none is tied to this colour, every variant counts. */
export function availabilityFor(variants: VariantRow[], colours: ColourRow[], colour: string): 'in_stock' | 'out_of_stock' {
  const wanted = norm(colour)
  const ids = new Set(colours.filter((c) => norm(c.color_name) === wanted).map((c) => c.id))
  const tied = variants.filter((v) => (v.color_id && ids.has(v.color_id)) || (wanted && norm(v.colour_name) === wanted))
  const pool = tied.length ? tied : variants
  return pool.some(live) ? 'in_stock' : 'out_of_stock'
}

export function useProductAvailability(productId: string, colour: string): Availability {
  const [data, setData] = useState<{ variants: VariantRow[]; colours: ColourRow[] } | 'error' | null>(null)
  const enabled = DATA_MODE === 'supabase' && Boolean(getSupabase())

  useEffect(() => {
    const supabase = getSupabase()
    if (!enabled || !supabase) return
    let cancelled = false
    setData(null)

    const load = async () => {
      const [v, c] = await Promise.all([
        supabase.from('product_variants').select('color_id, colour_name, stock_quantity, is_available').eq('product_id', productId),
        supabase.from('product_colors').select('id, color_name').eq('product_id', productId),
      ])
      if (cancelled) return
      if (v.error || c.error) setData((cur) => cur ?? 'error') // keep the last good value on a failed refresh
      else setData({ variants: (v.data ?? []) as VariantRow[], colours: (c.data ?? []) as ColourRow[] })
    }
    void load()
    const timer = window.setInterval(() => void load(), REFRESH_MS)
    const onVisible = () => { if (document.visibilityState === 'visible') void load() }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('focus', onVisible)
    return () => {
      cancelled = true
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('focus', onVisible)
    }
  }, [productId, enabled])

  if (!enabled) return 'unknown'
  if (data === null) return 'checking'
  if (data === 'error') return 'unknown'
  return availabilityFor(data.variants, data.colours, colour)
}
