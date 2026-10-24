/**
 * iPhone catalogue: the single source for the /iphones page.
 *
 * - Exactly thirteen models, in this order (newest generation first). Prices are the agreed starting prices (LKR).
 *   The four older Pro Max prices come from OWNER_PROPOSED_PRICES below (owner-proposed, not yet checked against
 *   Supabase). A model with price: null still shows "Price on enquiry" and is never treated as price 0.
 * - Every image is a public Supabase Storage file in the `product-images` bucket (exact file names supplied by the shop).
 * - The display / chip / camera lines are the manufacturer's published specifications for each model.
 *   Anything that is not verified is simply left out of the card.
 */

const IMAGE_BASE = 'https://wbfrnfpxvvrfyxmbumvu.supabase.co/storage/v1/object/public/product-images/'

/** Public URL of a file in the product-images bucket. */
export const productImageUrl = (file: string): string => IMAGE_BASE + file

export type ModelType = 'standard' | 'pro' | 'pro-max' | 'air' | 'e'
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
  /** colour shown when the catalogue first loads */
  defaultColour: string
  /** the model's own page */
  detailPath: string
}

/**
 * Owner-proposed starting prices (LKR) for the four Pro Max models that previously showed "Price on enquiry".
 * These are NOT yet verified against the Supabase products / product_variants records. To change one, edit it
 * here; to go back to "Price on enquiry", set it to null. Nothing else in the UI needs to change.
 */
const OWNER_PROPOSED_PRICES = {
  'iphone-17-pro-max': 415000,
  'iphone-16-pro-max': 395000,
  'iphone-15-pro-max': 350000,
  'iphone-14-pro-max': 310000,
} as const

const c = (name: string, family: ColourFamily, swatch: string, file: string): IPhoneColour => ({
  name,
  family,
  swatch,
  file,
})

/** The iPhone 18 Pro Max has its own dedicated page already. */
const PRO_MAX_PAGE = '/iphone-18-pro-max'

export const iphoneModels: IPhoneModel[] = [
  {
    id: 'iphone-18-pro-max',
    slug: 'iphone-18-pro-max',
    name: 'iPhone 18 Pro Max',
    year: 2026,
    type: 'pro-max',
    price: 560000,
    isNew: true,
    headline: 'The ultimate iPhone experience with next-level performance.',
    display: '6.9″ Display',
    chip: 'A20 Pro',
    camera: '48MP',
    detailPath: PRO_MAX_PAGE,
    defaultColour: 'Burgundy',
    colours: [
      c('Black', 'Black', '#1d1d1f', 'iphone-18-pro-max-black.png'),
      c('Silver', 'Silver', '#c9cacd', 'iphone-18-pro-max-silver.png'),
      c('Glacier', 'Blue', '#aebfcf', 'iphone-18-pro-max-glacier.png'),
      c('Burgundy', 'Red', '#6e2c3f', 'iphone-18-pro-max-burgundy.png'),
    ],
  },
  {
    id: 'iphone-18-pro',
    slug: 'iphone-18-pro',
    name: 'iPhone 18 Pro',
    year: 2026,
    type: 'pro',
    price: 560000,
    isNew: true,
    headline: 'Pro power. Perfectly balanced.',
    display: '6.3″ Display',
    chip: 'A20 Pro',
    camera: '48MP',
    detailPath: '/iphones/iphone-18-pro',
    defaultColour: 'Glacier',
    colours: [
      c('Black', 'Black', '#1d1d1f', 'iphone-18-pro-black.png'),
      c('Silver', 'Silver', '#c9cacd', 'iphone-18-pro-silver.png'),
      c('Glacier', 'Blue', '#aebfcf', 'iphone-18-pro-glacier.png'),
      c('Burgundy', 'Red', '#6e2c3f', 'iphone-18-pro-burgundy.png'),
    ],
  },
  {
    id: 'iphone-17-pro-max',
    slug: 'iphone-17-pro-max',
    name: 'iPhone 17 Pro Max',
    year: 2025,
    type: 'pro-max',
    price: OWNER_PROPOSED_PRICES['iphone-17-pro-max'],
    headline: 'Pro performance in a bold new finish.',
    display: '6.9″ Display',
    chip: 'A19 Pro',
    camera: '48MP',
    detailPath: '/iphones/iphone-17-pro-max',
    defaultColour: 'Cosmic Orange',
    colours: [
      c('Silver', 'Silver', '#cfd1d4', 'iphone-17-pro-max-silver.png'),
      c('Cosmic Orange', 'Orange', '#d9762b', 'iphone-17-pro-max-cosmic-orange.png'),
      c('Deep Blue', 'Blue', '#2a3a63', 'iphone-17-pro-max-deep-blue.png'),
    ],
  },
  {
    id: 'iphone-17',
    slug: 'iphone-17',
    name: 'iPhone 17',
    year: 2025,
    type: 'standard',
    price: 315000,
    headline: 'A bold new era.',
    display: '6.3″ Display',
    chip: 'A19',
    camera: '48MP',
    detailPath: '/iphones/iphone-17',
    defaultColour: 'Lavender',
    colours: [
      c('Black', 'Black', '#1f1f21', 'iphone-17-black.png'),
      c('White', 'White', '#f2f2f0', 'iphone-17-white.png'),
      c('Mist Blue', 'Blue', '#a9bfd6', 'iphone-17-mist-blue.png'),
      c('Sage', 'Green', '#a8b9a0', 'iphone-17-sage.png'),
      c('Lavender', 'Purple', '#b9a7d0', 'iphone-17-lavender.png'),
    ],
  },
  {
    id: 'iphone-air',
    slug: 'iphone-air',
    name: 'iPhone Air',
    year: 2025,
    type: 'air',
    price: 335000,
    headline: 'Incredibly thin. Impressively powerful.',
    display: '6.5″ Display',
    chip: 'A19 Pro',
    camera: '48MP',
    detailPath: '/iphones/iphone-air',
    defaultColour: 'Sky Blue',
    colours: [
      c('Sky Blue', 'Blue', '#a8c6e8', 'iphone-air-sky-blue.png'),
      c('Light Gold', 'Gold', '#e3cfa4', 'iphone-air-light-gold.png'),
      c('Cloud White', 'White', '#ececea', 'iphone-air-cloud-white.png'),
      c('Space Black', 'Black', '#2a2a2d', 'iphone-air-space-black.png'),
    ],
  },
  {
    id: 'iphone-17e',
    slug: 'iphone-17e',
    name: 'iPhone 17e',
    year: 2026,
    type: 'e',
    price: 280000,
    headline: 'Powerful performance. Great value.',
    display: '6.1″ Display',
    chip: 'A19',
    camera: '48MP',
    detailPath: '/iphones/iphone-17e',
    defaultColour: 'Black',
    colours: [
      c('Black', 'Black', '#1f1f21', 'iphone-17e-black.png'),
      c('White', 'White', '#f2f2f0', 'iphone-17e-white.png'),
      c('Soft Pink', 'Pink', '#f1c9d3', 'iphone-17e-soft-pink.png'),
    ],
  },
  {
    id: 'iphone-16-pro-max',
    slug: 'iphone-16-pro-max',
    name: 'iPhone 16 Pro Max',
    year: 2024,
    type: 'pro-max',
    price: OWNER_PROPOSED_PRICES['iphone-16-pro-max'],
    headline: 'Titanium strength. Pro-level power.',
    display: '6.9″ Display',
    chip: 'A18 Pro',
    camera: '48MP',
    detailPath: '/iphones/iphone-16-pro-max',
    defaultColour: 'Desert Titanium',
    colours: [
      c('Black Titanium', 'Black', '#2b2b2d', 'iphone-16-pro-max-black-titanium.png'),
      c('White Titanium', 'White', '#e9e8e4', 'iphone-16-pro-max-white-titanium.png'),
      c('Natural Titanium', 'Silver', '#b8b2a7', 'iphone-16-pro-max-natural-titanium.png'),
      c('Desert Titanium', 'Gold', '#bfa48a', 'iphone-16-pro-max-desert-titanium.png'),
    ],
  },
  {
    id: 'iphone-16',
    slug: 'iphone-16',
    name: 'iPhone 16',
    year: 2024,
    type: 'standard',
    price: 255000,
    headline: 'A smarter, brighter everyday iPhone.',
    display: '6.1″ Display',
    chip: 'A18',
    camera: '48MP',
    detailPath: '/iphones/iphone-16',
    defaultColour: 'Ultramarine',
    colours: [
      c('Black', 'Black', '#1f1f21', 'iphone-16-black.png'),
      c('White', 'White', '#f2f2f0', 'iphone-16-white.png'),
      c('Pink', 'Pink', '#f3b5c8', 'iphone-16-pink.png'),
      c('Teal', 'Teal', '#8fbfbc', 'iphone-16-teal.png'),
      c('Ultramarine', 'Blue', '#6b86f0', 'iphone-16-ultramarine.png'),
    ],
  },
  {
    id: 'iphone-16e',
    slug: 'iphone-16e',
    name: 'iPhone 16e',
    year: 2025,
    type: 'e',
    price: 250000,
    headline: 'Essential power. Incredible value.',
    display: '6.1″ Display',
    chip: 'A18',
    camera: '48MP',
    detailPath: '/iphones/iphone-16e',
    defaultColour: 'White',
    colours: [
      c('Black', 'Black', '#1f1f21', 'iphone-16e-black.png'),
      c('White', 'White', '#f2f2f0', 'iphone-16e-white.png'),
    ],
  },
  {
    id: 'iphone-15-pro-max',
    slug: 'iphone-15-pro-max',
    name: 'iPhone 15 Pro Max',
    year: 2023,
    type: 'pro-max',
    price: OWNER_PROPOSED_PRICES['iphone-15-pro-max'],
    headline: 'Titanium design. Serious Pro performance.',
    display: '6.7″ Display',
    chip: 'A17 Pro',
    camera: '48MP',
    detailPath: '/iphones/iphone-15-pro-max',
    defaultColour: 'Blue Titanium',
    colours: [
      c('Black Titanium', 'Black', '#3a3b3d', 'iphone-15-pro-max-black-titanium.png'),
      c('Blue Titanium', 'Blue', '#4a5a6c', 'iphone-15-pro-max-blue-titanium.png'),
      c('Natural Titanium', 'Silver', '#a8a299', 'iphone-15-pro-max-natural-titanium.png'),
      c('White Titanium', 'White', '#e4e3df', 'iphone-15-pro-max-white-titanium.png'),
    ],
  },
  {
    id: 'iphone-15',
    slug: 'iphone-15',
    name: 'iPhone 15',
    year: 2023,
    type: 'standard',
    price: 225000,
    headline: 'New camera. New possibilities.',
    display: '6.1″ Display',
    chip: 'A16',
    camera: '48MP',
    detailPath: '/iphones/iphone-15',
    defaultColour: 'Black',
    colours: [
      c('Black', 'Black', '#3a3b3d', 'iphone-15-black.png'),
      c('Blue', 'Blue', '#b6c8d6', 'iphone-15-blue.png'),
      c('Green', 'Green', '#c9d8c4', 'iphone-15-green.png'),
      c('Yellow', 'Yellow', '#efe3a7', 'iphone-15-yellow.png'),
      c('Pink', 'Pink', '#f2d4d3', 'iphone-15-pink.png'),
    ],
  },
  {
    id: 'iphone-14-pro-max',
    slug: 'iphone-14-pro-max',
    name: 'iPhone 14 Pro Max',
    year: 2022,
    type: 'pro-max',
    price: OWNER_PROPOSED_PRICES['iphone-14-pro-max'],
    headline: 'The big Pro with a brilliant camera.',
    display: '6.7″ Display',
    chip: 'A16',
    camera: '48MP',
    detailPath: '/iphones/iphone-14-pro-max',
    defaultColour: 'Deep Purple',
    colours: [
      c('Deep Purple', 'Purple', '#4d3f63', 'iphone-14-pro-max-deep-purple.png'),
      c('Gold', 'Gold', '#ecd9b8', 'iphone-14-pro-max-gold.png'),
      c('Silver', 'Silver', '#e3e3e1', 'iphone-14-pro-max-silver.png'),
      c('Space Black', 'Black', '#2c2d30', 'iphone-14-pro-max-space-black.png'),
    ],
  },
  {
    id: 'iphone-14',
    slug: 'iphone-14',
    name: 'iPhone 14',
    year: 2022,
    type: 'standard',
    price: 185000,
    headline: 'Big performance. Bigger possibilities.',
    display: '6.1″ Display',
    chip: 'A15',
    camera: '12MP',
    detailPath: '/iphones/iphone-14',
    defaultColour: 'Midnight',
    colours: [
      c('Midnight', 'Black', '#232a35', 'iphone-14-midnight.png'),
      c('Starlight', 'White', '#efe9e0', 'iphone-14-starlight.png'),
      c('Blue', 'Blue', '#a9c1dc', 'iphone-14-blue.png'),
      c('Purple', 'Purple', '#cfc3e1', 'iphone-14-purple.png'),
      c('Product Red', 'Red', '#c0252d', 'iphone-14-product-red.png'),
      c('Yellow', 'Yellow', '#f3e08a', 'iphone-14-yellow.png'),
    ],
  },
]

/* ---------- filter options ---------- */

export const typeLabels: Record<ModelType, string> = {
  standard: 'Standard',
  pro: 'Pro',
  'pro-max': 'Pro Max',
  air: 'Air',
  e: 'e models',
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
