import { DATA_MODE, type DataMode } from '../config/dataMode'
import type { Banner } from '../types/catalogue'
import type { HeroPhone } from './heroPhones'
import type { IPhoneModel } from './iphones'
import { localCatalogue } from './local/localCatalogue'
import type { MacModel } from './macs'
import type { Product } from './products'

/**
 * Everything the public catalogue needs, in the shapes the existing pages and cards already use
 * (IPhoneModel for /iphones, MacModel for /store/mac, Product for the other categories, HeroPhone for the homepage hero).
 */
export interface CatalogueData {
  iphones: IPhoneModel[]
  macs: MacModel[]
  ipads: Product[]
  watches: Product[]
  airpods: Product[]
  accessories: Product[]
  /** configured hero phones in display order; empty means "none configured" (the hero then shows neutral placeholders) */
  heroPhones: HeroPhone[]
}

export const EMPTY_CATALOGUE: CatalogueData = {
  iphones: [],
  macs: [],
  ipads: [],
  watches: [],
  airpods: [],
  accessories: [],
  heroPhones: [],
}

/**
 * The one door the UI uses to read catalogue content. Components depend on this interface (through useCatalogue),
 * never on Supabase or on a data file.
 *
 * Only the LOCAL repository exists today. A Supabase repository is intentionally NOT written yet: build it after the real
 * tables and policies have been inspected so it reuses them instead of creating duplicates. It will map database rows
 * (see the DB-shaped types in src/types/catalogue.ts and the rules in src/lib/catalogueRules.ts) into CatalogueData.
 * Public reads must return published content only. Writes belong to the future owner-only dashboard, not here.
 */
export interface CatalogueRepository {
  readonly source: DataMode
  /** Data that is already in memory (local source), so the first render needs no loading state. */
  readonly initialData?: CatalogueData
  loadCatalogue(): Promise<CatalogueData>
  listBanners(): Promise<Banner[]>
}

/** Local development source: returns only what is in src/data/local/localCatalogue.ts (empty by default) and makes no network request. */
export const localRepository: CatalogueRepository = {
  source: 'local',
  initialData: localCatalogue,
  loadCatalogue: async () => localCatalogue,
  listBanners: async () => [],
}

let warned = false

/** Local source for now. Return the Supabase repository here, in 'supabase' mode, once it exists. */
export function getRepository(): CatalogueRepository {
  if (DATA_MODE === 'supabase' && !warned && import.meta.env.DEV) {
    warned = true
    console.warn('[AFA store] Data mode is "supabase" but no Supabase repository exists yet: the catalogue stays empty.')
  }
  return localRepository
}
