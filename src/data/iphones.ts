
/**
 * iPhone catalogue: types and filter options for the /iphones page.
 *
 * The iPhone RECORDS are no longer written in this file. They come from the catalogue repository
 * (src/data/repository.ts -> useCatalogue().iphoneModels): local mode reads src/data/local/localCatalogue.ts (empty by default),
 * and a Supabase repository will supply them once it exists. A model with price: null shows "Price on enquiry" and is never treated as price 0.
 */


/**
 * URL of a product image file.
 *  - a path inside /public ("/products/x.png"), an https URL or a data: URL is used as it is;
 *  - a bare file name is a file in the Supabase `product-images` bucket, except in local mode, where it is looked up in /public/products
 *    so local development never contacts Supabase.
 */
export const productImageUrl = (file: string): string => {
  if (file.startsWith('/') || file.startsWith('http') || file.startsWith('data:')) return file
  return `/products/${file}`
}
export type ModelType =
  | 'standard'
  | 'pro'
  | 'pro-max'
  | 'air'
  | 'e'
  | 'fold'
export type ColourFamily =
  | 'Black' | 'White' | 'Silver' | 'Blue' | 'Green' | 'Pink' | 'Purple' | 'Red' | 'Gold' | 'Yellow' | 'Teal' | 'Orange'

export interface IPhoneColour {
  /** Apple's colour name */
  name: string
  /** the group used by the Colour filter */
  family: ColourFamily
  /** colour of the swatch dot (display only) */
  swatch: string
  /** file in the product-images bucket */
  file: string
}

export interface IPhoneModel {
  id: string
  /** url part of the detail page when the model has no dedicated page yet */
  slug: string
  name: string
  modelNumber?: string
  description?: string
  year: number
  type: ModelType
  /** confirmed starting price in LKR; null = not confirmed yet, shown as "Price on enquiry" */
  price: number | null
  isNew?: boolean
  headline: string
  display: string
  chip: string
  camera: string
  colours: IPhoneColour[]
  /** every product image, main image first (products.main_image_url + images); fallback when a colour image fails */
  images?: string[]
  /** every specification published for the model (Supabase `product_specs` + variant storage); detail page only */
  specItems?: { label: string; value: string }[]
  /** admin-configured highlights, when the shop has entered any; detail page only */
  highlights?: { title: string; text?: string; icon?: string }[]
  /** colour shown when the catalogue first loads */
  defaultColour: string
  /** the model's own page */
  detailPath: string
}

/* ---------- filter options ---------- */


export const typeLabels: Record<ModelType, string> = {
  standard: 'Standard',
  pro: 'Pro',
  'pro-max': 'Pro Max',
  air: 'Air',
  e: 'e models',
  fold: 'Fold',
}

export const priceRanges = [
  { id: 'under-250', label: 'Under Rs. 250,000', test: (p: number) => p < 250000 },
  { id: '250-350', label: 'Rs. 250,000 – 349,999', test: (p: number) => p >= 250000 && p < 350000 },
  { id: '350-plus', label: 'Rs. 350,000 and above', test: (p: number) => p >= 350000 },
] as const

/** Filter choice for models whose price has not been confirmed yet. */
export const ENQUIRY_RANGE_ID = 'enquiry'
export const ENQUIRY_LABEL = 'Price on enquiry'

export const colourFamilies: ColourFamily[] = [
  'Black', 'White', 'Silver', 'Blue', 'Green', 'Pink', 'Purple', 'Red', 'Orange', 'Gold', 'Yellow', 'Teal',
]

export const formatPrice = (lkr: number): string => `Rs. ${lkr.toLocaleString('en-US')}`
