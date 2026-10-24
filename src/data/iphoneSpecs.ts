/**
 * UI-only configuration for the iPhone 18 Pro Max specification cards.
 *
 * This file holds NO technical specifications. Titles, icons and the short card / panel lines are
 * presentation text; every specification value (rows, numbers, notes, disclaimers) is loaded from
 * Supabase: table `product_specs`, one JSONB column per category (see src/lib/productSpecs.ts).
 */

export type SpecIcon =
  | 'smartphone' | 'camera' | 'cpu' | 'battery' | 'storage'
  | 'design' | 'connectivity' | 'software' | 'durability' | 'box'

export type SpecStatus = 'included' | 'not-included' | 'sold-separately'

/** One readable row in the detail panel, built from the database JSON by src/lib/specsFromJson.ts */
export interface SpecRow {
  label: string
  /** the important part (shown bold) */
  value?: string
  /** the rest of the sentence (softer colour) */
  detail?: string
  /** small glass chips (lists of short values) */
  chips?: string[]
  /** neat 2-column mini grid (flat objects, e.g. dimensions) */
  grid?: Array<{ label: string; value: string }>
  /** several lines (lists of longer values) */
  lines?: string[]
  /** included / not included / sold separately pill */
  status?: SpecStatus
  /** the database has no value for this row */
  missing?: boolean
}

export interface SpecNote {
  tone: 'info' | 'warning'
  text: string
}

export interface SpecCategoryUI {
  id: string
  /** the JSONB column in `product_specs` that holds this category */
  dbField: string
  icon: SpecIcon
  title: string
  /** short line on the card in the grid (UI text) */
  cardDesc: string
  /** default line under the title in the panel (the database can override it with a "subtitle" key) */
  subtitle: string
}

/** A category after its database content has been turned into rows. */
export interface SpecCategory extends SpecCategoryUI {
  rows: SpecRow[]
  notes: SpecNote[]
  /** false when the database has nothing for this category */
  available: boolean
}

/** Shown in every panel unless `product_specs.verified` is true. */
export const SPECS_VERIFICATION_NOTE =
  'Specifications are not yet independently verified against official Apple information and may change.'

export const SPEC_CATEGORY_UI: SpecCategoryUI[] = [
  { id: 'display', dbField: 'display', icon: 'smartphone', title: 'Display',
    cardDesc: 'Screen technology, resolution, refresh rate and brightness.',
    subtitle: 'A brilliant display built for detail, colour, and smooth interaction.' },
  { id: 'camera', dbField: 'camera', icon: 'camera', title: 'Camera',
    cardDesc: 'Camera system, zoom and video capabilities.',
    subtitle: 'Capture detailed photos and professional-quality video.' },
  { id: 'performance', dbField: 'performance', icon: 'cpu', title: 'Performance',
    cardDesc: 'Processor, graphics and memory.',
    subtitle: 'Power for demanding apps, advanced graphics, and AI-powered experiences.' },
  { id: 'battery', dbField: 'battery', icon: 'battery', title: 'Battery',
    cardDesc: 'Battery life, charging and power efficiency.',
    subtitle: 'Battery life, charging, and power efficiency.' },
  { id: 'storage', dbField: 'storage', icon: 'storage', title: 'Storage',
    cardDesc: 'Available storage configurations.',
    subtitle: 'Choose the capacity that suits your digital life.' },
  { id: 'design', dbField: 'design', icon: 'design', title: 'Design',
    cardDesc: 'Materials, dimensions, weight and available colours.',
    subtitle: 'Refined materials, carefully considered dimensions, and distinctive finishes.' },
  { id: 'connectivity', dbField: 'connectivity', icon: 'connectivity', title: 'Connectivity',
    cardDesc: 'Cellular, Wi-Fi, Bluetooth, USB and other supported connections.',
    subtitle: 'Connect to networks, wireless accessories, and compatible devices.' },
  { id: 'software', dbField: 'software', icon: 'software', title: 'Software',
    cardDesc: 'Operating system and supported software features.',
    subtitle: 'A connected experience with built-in apps, privacy, and accessibility features.' },
  { id: 'durability', dbField: 'durability', icon: 'durability', title: 'Durability',
    cardDesc: 'Water and dust resistance.',
    subtitle: 'Protective materials and tested resistance to water and dust.' },
  { id: 'box', dbField: 'in_the_box', icon: 'box', title: 'In the Box',
    cardDesc: 'Included accessories and documentation.',
    subtitle: 'Everything included to get started.' },
]
