import type { Banner, CatalogueProduct, HeroConfig } from '../types/catalogue'

/**
 * The one door the UI uses to read catalogue content. Components should depend on this interface, not on Supabase.
 *
 * Only LOCAL mode exists today. A Supabase implementation is intentionally NOT written yet: it must be built after
 * the real tables and policies have been inspected, so it reuses them instead of creating duplicates.
 * Public reads must return published content only. Writes belong to the future owner-only dashboard.
 */
export interface CatalogueRepository {
  readonly source: 'local' | 'supabase'
  listProducts(): Promise<CatalogueProduct[]>
  getHeroConfig(): Promise<HeroConfig | null>
  listBanners(): Promise<Banner[]>
}

/** Local development source: returns no records, so nothing fabricated can appear, and makes no network requests. */
export const localRepository: CatalogueRepository = {
  source: 'local',
  listProducts: async () => [],
  getHeroConfig: async () => null,
  listBanners: async () => [],
}

/** Always the local source for now. Swap in a Supabase repository here once it exists. */
export function getRepository(): CatalogueRepository {
  return localRepository
}
