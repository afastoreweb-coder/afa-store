import { useCallback, useEffect, useState } from 'react'
import { supabase, isSupabaseConfigured } from './supabase'

/** iPhone 18 Pro Max in the `products` table. */
export const IPHONE_18_PRO_MAX_PRODUCT_ID = '9309619d-17b7-43a2-b2d7-f81bf94cd28d'

/** Column of `product_specs` that points to the product. Change it here if your column has another name. */
const PRODUCT_COLUMN = 'product_id'

export interface ProductSpecsRecord {
  /** `product_specs.verified`; null when the column is missing */
  verified: boolean | null
  /** the whole row: the JSONB category columns are read from here */
  fields: Record<string, unknown>
}

export type SpecsLoadState =
  | { status: 'loading' }
  | { status: 'ready'; record: ProductSpecsRecord }
  | { status: 'empty' }
  | { status: 'error'; message: string }

const cache = new Map<string, ProductSpecsRecord>()

async function fetchRecord(productId: string): Promise<ProductSpecsRecord | null> {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase is not configured (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY are missing).')
  }
  // Uses the project's existing client (anon key), so Row Level Security applies.
  const { data, error } = await supabase
    .from('product_specs')
    .select('*')
    .eq(PRODUCT_COLUMN, productId)
    .limit(1)
    .maybeSingle()
  if (error) throw new Error(error.message)
  if (!data) return null
  const fields = data as Record<string, unknown>
  return { verified: typeof fields.verified === 'boolean' ? fields.verified : null, fields }
}

/** Same loader and cache as the hook below, for code that needs several products at once (Compare section). */
export async function getProductSpecs(productId: string): Promise<ProductSpecsRecord | null> {
  const hit = cache.get(productId)
  if (hit) return hit
  const record = await fetchRecord(productId)
  if (record) cache.set(productId, record)
  return record
}

/** Loads the specification row of one product from Supabase (cached after the first load). */
export function useProductSpecs(productId: string): { state: SpecsLoadState; reload: () => void } {
  const [attempt, setAttempt] = useState(0)
  const [state, setState] = useState<SpecsLoadState>(() => {
    const hit = cache.get(productId)
    return hit ? { status: 'ready', record: hit } : { status: 'loading' }
  })

  useEffect(() => {
    const hit = cache.get(productId)
    if (hit) { setState({ status: 'ready', record: hit }); return }
    let cancelled = false
    setState({ status: 'loading' })
    fetchRecord(productId)
      .then((record) => {
        if (cancelled) return
        if (!record) { setState({ status: 'empty' }); return }
        cache.set(productId, record)
        setState({ status: 'ready', record })
      })
      .catch((e: unknown) => {
        if (!cancelled) setState({ status: 'error', message: e instanceof Error ? e.message : 'Could not load the specifications.' })
      })
    return () => { cancelled = true }
  }, [productId, attempt])

  const reload = useCallback(() => setAttempt((n) => n + 1), [])
  return { state, reload }
}
