import type { PreOwnedProduct } from '../../types/preOwned'

/**
 * The one door the Pre-Owned pages use to read pre-owned stock. Pages call these functions and never import a data file.
 *
 * There is no stock in the code: the list is empty until real products are supplied, and the pages then show their empty
 * state. When the AFA Store admin dashboard and the Supabase `pre_owned_products` table exist, replace the body of
 * `loadPreOwnedProducts` with a query that returns PreOwnedProduct records (the snake_case field names in
 * types/preOwned.ts are the intended column names) and keep the signature: nothing else has to change.
 * Pre-owned stock deliberately stays separate from the brand-new catalogue.
 */
export function loadPreOwnedProducts(): PreOwnedProduct[] {
  return []
}

export function findPreOwnedBySlug(slug: string | undefined): PreOwnedProduct | undefined {
  if (!slug) return undefined
  return loadPreOwnedProducts().find((p) => p.slug === slug)
}
