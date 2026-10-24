import type { CatalogueData } from '../repository'

/**
 * LOCAL DEVELOPMENT DATA - intentionally EMPTY.
 *
 * This is the only place local mode reads catalogue records from (src/config/dataMode.ts, VITE_DATA_MODE=local).
 * No product, price, colour, image or hero phone is hardcoded anywhere else in the app, and nothing is invented as a
 * fallback: while these arrays are empty the product pages show their empty states and the hero shows neutral placeholders.
 *
 * To try the site with a few records while developing, add real-shaped entries here (and remove them before committing):
 *   iphones      -> IPhoneModel   (src/data/iphones.ts)
 *   macs         -> MacModel      (src/data/macs.ts)
 *   ipads, watches, airpods, accessories -> Product (src/data/products.ts)
 *   heroPhones   -> HeroPhone     (src/data/heroPhones.ts), up to 5; fewer than 5 simply shows fewer phones
 * Image files for local records can be paths inside /public (e.g. "/products/airpods-5.png"), which need no Supabase.
 */
export const localCatalogue: CatalogueData = {
  iphones: [],
  macs: [],
  ipads: [],
  watches: [],
  airpods: [],
  accessories: [],
  heroPhones: [],
}
