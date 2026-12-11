/**
 * Pre-owned iPhone data model.
 *
 * Field names are snake_case on purpose: they match the columns the future Supabase `pre_owned_products` table is expected
 * to use, so a repository can return rows without remapping. Nothing here talks to a database.
 *
 * `condition` ('new' | 'pre_owned') is the shared discriminator for brand-new and pre-owned stock. Brand-new products keep using
 * the existing Product / IPhoneModel types; every field below that only makes sense for used phones is optional so a
 * brand-new product can reuse the same shape later without filling them in.
 */

export type ProductCondition = 'new' | 'pre_owned'

/** The grade shown on the card badge. */
export type PhysicalCondition = 'Like New' | 'Excellent' | 'Good' | 'Used'

export type Availability = 'in_stock' | 'reserved' | 'sold'

/** Result of inspecting one component. It always comes from the store owner's inspection, never from a default. */
export type CheckStatus = 'working' | 'issue' | 'not_tested'

/**
 * Reads a saved inspection status into one of the three known values. Accepts the stored values plus common spellings
 * (case, spaces, "not working", "failed"). Anything unrecognised is 'not_tested', which the customer page hides, so a
 * value we do not understand can never show a green tick.
 */
export function normalizeCheckStatus(value: unknown): CheckStatus {
  const s = String(value ?? '').trim().toLowerCase().replace(/[\s_-]+/g, ' ')
  if (s === 'working' || s === 'pass' || s === 'passed' || s === 'ok') return 'working'
  if (s === 'issue' || s === 'issues' || s === 'not working' || s === 'fail' || s === 'failed' || s === 'faulty') return 'issue'
  return 'not_tested'
}

/** The components every pre-owned phone is inspected for, in the order they are shown. The admin form should offer exactly these. */
export const DEVICE_CHECK_FIELDS = [
  { key: 'display', label: 'Display' },
  { key: 'touchscreen', label: 'Touchscreen' },
  { key: 'face_id', label: 'Face ID' },
  { key: 'front_camera', label: 'Front Camera' },
  { key: 'rear_cameras', label: 'Rear Cameras' },
  { key: 'flash', label: 'Flash' },
  { key: 'speakers', label: 'Speakers' },
  { key: 'microphone', label: 'Microphone' },
  { key: 'earpiece', label: 'Earpiece' },
  { key: 'volume_buttons', label: 'Volume Buttons' },
  { key: 'power_button', label: 'Power Button' },
  { key: 'charging_port', label: 'Charging Port' },
  { key: 'wifi', label: 'Wi-Fi' },
  { key: 'bluetooth', label: 'Bluetooth' },
  { key: 'mobile_network', label: 'Mobile Network' },
  { key: 'sim_esim', label: 'SIM / eSIM' },
  { key: 'vibration', label: 'Vibration' },
  { key: 'proximity_sensor', label: 'Proximity Sensor' },
] as const

export interface PreOwnedImage {
  src: string
  alt: string
  /** short thumbnail caption, e.g. "Front", "Back", "Side" */
  label?: string
}

/**
 * One inspected component.
 * status 'working' = green tick, 'issue' = red cross (add a short `note`), 'not_tested' = grey dash.
 * `key` is one of DEVICE_CHECK_FIELDS; any other key is shown as an extra "other component" using its `label`.
 * Example of a faulty Face ID:  { key: 'face_id', label: 'Face ID', status: 'issue', note: 'Not working' }
 */
export interface DeviceCheck {
  key: string
  label: string
  status: CheckStatus
  /** Short owner-written detail. For 'issue' it describes the problem, e.g. "Intermittent connection"; for 'working' it may say e.g. "Fully working". */
  note?: string
}

export interface ConditionReportItem {
  label: string
  value: string
}

export interface SpecItem {
  label: string
  value: string
}

export interface PreOwnedProduct {
  /** Stable identifier used in WhatsApp enquiries and the wishlist, e.g. "PO-15PM-256-NT". */
  id: string
  condition: 'pre_owned'
  /** Unique URL segment: /pre-owned-iphones/<slug> */
  slug: string
  /** Model name, e.g. "iPhone 15 Pro Max" */
  name: string
  storage: string
  color: string
  price_lkr: number
  /** Only set when the shop really has a previous price. The discount badge is calculated from it. */
  previous_price_lkr?: number
  /** Percentage as measured on the phone. null/undefined = not recorded, so nothing is shown. */
  battery_health?: number | null
  physical_condition: PhysicalCondition
  /** e.g. "3 Months". Leave undefined when no warranty has been confirmed. */
  warranty?: string
  /** e.g. "Dual SIM (eSIM + Nano)" */
  sim?: string
  description?: string
  images: PreOwnedImage[]
  /** Optional walkthrough video (resolved public URL from the pre-owned-videos bucket). */
  video_url?: string
  device_checks?: DeviceCheck[]
  condition_report?: ConditionReportItem[]
  specifications?: SpecItem[]
  box_contents?: string[]
  availability: Availability
  release_year?: number
  /** ISO date; used for the "Newest first" sort */
  created_at: string
}
