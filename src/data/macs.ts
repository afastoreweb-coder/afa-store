/**
 * Mac catalogue (/store/mac): types for the Mac page.
 *
 * The Mac RECORDS are no longer written in this file. They come from the catalogue repository
 * (src/data/repository.ts -> useCatalogue().macModels): local mode reads src/data/local/localCatalogue.ts (empty by default).
 * - price: null shows "Price coming soon" and is never treated as 0.
 * - colours[].file is an image file name (see productImageUrl in ./iphones). With no image the card shows the AFA emblem.
 */
export type MacFamily = 'MacBook Air' | 'MacBook Pro' | 'iMac' | 'Mac mini' | 'Mac Studio' | 'Mac Pro' | 'Mac'

export interface MacColour {
  name: string
  swatch: string
  /** file in the product-images bucket */
  file: string
}

export interface MacModel {
  id: string
  name: string
  family: MacFamily
  /** e.g. "13-inch" */
  screen: string
  chip: string
  /** unified memory from the product specs, e.g. "16 GB"; empty when the shop has not entered it */
  memory?: string
  /** storage options taken from the available variants, e.g. "256 GB, 512 GB"; empty when none */
  storage?: string
  price: number | null
  headline: string
  colours: MacColour[]
  detailPath: string
}
