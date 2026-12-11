import { useEffect, useSyncExternalStore } from 'react'
import { getSupabase } from '../../lib/supabase'
import { resolveImageUrl } from '../../lib/productImages'
import { normalizeCheckStatus } from '../../types/preOwned'
import type { Availability, DeviceCheck, PhysicalCondition, PreOwnedImage, PreOwnedProduct } from '../../types/preOwned'

/**
 * The one door the Pre-Owned pages use to read pre-owned stock. Pages call these functions and never import a data file.
 *
 * Stock comes from the Supabase `pre_owned_products` table. Only rows with status = 'published' are ever requested, and the
 * table's RLS policy ("Public reads published pre-owned phones") enforces the same on the server, so drafts and archived
 * phones never reach the public site. The IMEI lives in `pre_owned_private_details`, which is never queried here.
 * Pre-owned stock deliberately stays separate from the brand-new catalogue.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>

/** Public columns only. Nothing admin-only (stock counts, status flags, cost) is selected. */
const BASE_COLUMNS = 'id, slug, name, storage, color, price_lkr, previous_price_lkr, battery_health, physical_condition, warranty, sim, description, images, device_checks, condition_report, specifications, box_contents, availability, release_year, created_at'
const COLUMNS = `${BASE_COLUMNS}, video_path`
const VIDEO_BUCKET = 'pre-owned-videos'

function videoPublicUrl(path: unknown): string | undefined {
  if (typeof path !== 'string' || !path.trim()) return undefined
  if (/^https?:\/\//i.test(path)) return path
  return getSupabase()?.storage.from(VIDEO_BUCKET).getPublicUrl(path).data.publicUrl
}

const text = (v: unknown): string | undefined => (typeof v === 'string' && v.trim() ? v : undefined)
const num = (v: unknown): number | undefined => (v == null || v === '' || Number.isNaN(Number(v)) ? undefined : Number(v))
const arr = <T,>(v: unknown, ok: (x: Row) => boolean, map: (x: Row) => T): T[] | undefined => {
  if (!Array.isArray(v)) return undefined
  const out = v.filter((x) => x && typeof x === 'object' && ok(x as Row)).map((x) => map(x as Row))
  return out.length ? out : undefined
}

function toProduct(r: Row): PreOwnedProduct {
  const availability: Availability = r.availability === 'sold' || r.availability === 'reserved' ? r.availability : 'in_stock'
  // Same resolver and the same rules as the admin pre-owned list (lib/productImages).
  const images: PreOwnedImage[] = (Array.isArray(r.images) ? r.images : []).flatMap((i: Row) => {
    const src = i && typeof i === 'object' ? resolveImageUrl(i.src) : resolveImageUrl(i)
    return src ? [{ src, alt: i && typeof i === 'object' ? String(i.alt ?? '') : '', label: i && typeof i === 'object' ? text(i.label) : undefined }] : []
  }).filter((img: PreOwnedImage, n: number, all: PreOwnedImage[]) => all.findIndex((x) => x.src === img.src) === n)
  return {
    id: String(r.id), condition: 'pre_owned', slug: String(r.slug), name: String(r.name), storage: String(r.storage ?? ''), color: String(r.color ?? ''),
    price_lkr: Number(r.price_lkr) || 0,
    previous_price_lkr: num(r.previous_price_lkr),
    battery_health: num(r.battery_health) ?? null,
    physical_condition: String(r.physical_condition ?? '') as PhysicalCondition,
    warranty: text(r.warranty), sim: text(r.sim), description: text(r.description),
    images,
    video_url: videoPublicUrl(r.video_path),
    device_checks: arr<DeviceCheck>(r.device_checks, (c) => typeof c.key === 'string', (c) => ({ key: c.key, label: String(c.label ?? c.key), status: normalizeCheckStatus(c.status), note: text(c.note) })),
    condition_report: arr(r.condition_report, (c) => typeof c.label === 'string' && c.label.trim() !== '' && typeof c.value === 'string' && c.value.trim() !== '', (c) => ({ label: c.label, value: c.value })),
    specifications: arr(r.specifications, (c) => typeof c.label === 'string' && c.label.trim() !== '' && typeof c.value === 'string' && c.value.trim() !== '', (c) => ({ label: c.label, value: c.value })),
    box_contents: Array.isArray(r.box_contents) ? (r.box_contents.map((b: unknown) => String(b ?? '').trim()).filter(Boolean) as string[]) : undefined,
    availability, release_year: num(r.release_year),
    created_at: r.created_at ? String(r.created_at) : '',
  }
}

/* ------------------------------------------------------------------ shared store */

interface State { products: PreOwnedProduct[]; loaded: boolean }
let state: State = { products: [], loaded: false }
let inflight: Promise<void> | null = null
let realtimeStarted = false
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l) } }
const snapshot = () => state

/** Reloads the published phones from Supabase. Concurrent calls share one request. On failure the previous list is kept. */
export function refreshPreOwnedProducts(): Promise<void> {
  if (inflight) return inflight
  const supabase = getSupabase()
  if (!supabase) { state = { ...state, loaded: true }; emit(); return Promise.resolve() }
  inflight = (async () => {
    try {
      const query = (cols: string) => supabase.from('pre_owned_products').select(cols).eq('status', 'published').order('created_at', { ascending: false })
      let { data, error } = await query(COLUMNS)
      // The video_path column is optional during rollout; load products without video until it exists.
      if (error && /video_path/i.test(error.message)) ({ data, error } = await query(BASE_COLUMNS))
      if (error) throw error
      state = { products: ((data ?? []) as unknown as Row[]).map(toProduct), loaded: true }
    } catch (e) {
      console.warn('Could not load pre-owned phones.', e)
      state = { ...state, loaded: true }
    } finally {
      inflight = null
      emit()
    }
  })()
  return inflight
}

/** The phones loaded so far (empty until the first load finishes). Pages should prefer usePreOwnedProducts. */
export function loadPreOwnedProducts(): PreOwnedProduct[] {
  return state.products
}

export function findPreOwnedBySlug(slug: string | undefined): PreOwnedProduct | undefined {
  if (!slug) return undefined
  return state.products.find((p) => p.slug === slug)
}

/** Published pre-owned phones for the public pages. Refreshes on mount so new or unpublished phones show up straight away. */
function ensurePreOwnedRealtime(): void {
  const supabase = getSupabase()
  if (!supabase || realtimeStarted) return
  realtimeStarted = true
  supabase
    .channel('afa-public-preowned-products')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'pre_owned_products' }, () => {
      // Re-query through the same public-column selector so publish, edit, sold, unpublish and delete
      // changes are reflected consistently in both the homepage and catalogue.
      void refreshPreOwnedProducts()
    })
    .subscribe()
}

export function usePreOwnedProducts(): { products: PreOwnedProduct[]; loading: boolean } {
  const s = useSyncExternalStore(subscribe, snapshot, snapshot)
  useEffect(() => {
    ensurePreOwnedRealtime()
    void refreshPreOwnedProducts()
    // Revalidate when a customer returns to the tab, covering changes made while the browser was asleep
    // or when a Realtime connection was temporarily unavailable.
    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') void refreshPreOwnedProducts()
    }
    window.addEventListener('focus', refreshWhenVisible)
    document.addEventListener('visibilitychange', refreshWhenVisible)
    return () => {
      window.removeEventListener('focus', refreshWhenVisible)
      document.removeEventListener('visibilitychange', refreshWhenVisible)
    }
  }, [])
  return { products: s.products, loading: !s.loaded }
}
