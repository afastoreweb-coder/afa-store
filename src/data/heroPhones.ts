export type CameraLayout = 'triple' | 'dual' | 'single' | 'bar'

export interface PhoneSpec {
  value: string
  label: string
}

/**
 * One phone in the homepage hero slider. The slider shows up to HERO_SLOT_COUNT of these, in order.
 * The records are NOT hardcoded any more: they come from the catalogue repository (src/data/repository.ts), so which phones
 * appear can later be configured from the database. Only id, name, color and camera are used by the slider today.
 */
export interface HeroPhone {
  id: string
  name: string
  headline?: string
  description?: string
  specs?: PhoneSpec[]
  /** Phone render: a path inside /public ("/phones/x.png"), a full https URL, or a file name in the Supabase render bucket. */
  image?: string
  /** Colours for the CSS fallback render, shown when there is no image or it fails to load. */
  color: string
  glow?: string
  camera: CameraLayout
  /** Optional per-phone image scale (compensates for transparent padding in a render). Defaults to 1. */
  imageScale?: number
  sourceUrl?: string
}

/** The hero has five phone positions (centre + two on each side). */
export const HERO_SLOT_COUNT = 5

/**
 * Shown ONLY when no hero phones are configured. These are neutral drawn phones with no model name, image, price or spec,
 * so the five-phone layout and its animation stay intact without presenting any product that does not exist.
 */
const PLACEHOLDER_COLOURS = ['#2a2d35', '#343843', '#3d424e', '#2f333c', '#262930']
export const HERO_PLACEHOLDERS: HeroPhone[] = PLACEHOLDER_COLOURS.map((color, i) => ({
  id: `placeholder-${i + 1}`,
  name: `Featured phone ${i + 1}`,
  color,
  camera: 'dual',
}))

/** The phones the hero should show: the configured ones (at most five), or the neutral placeholders when there are none. */
export function resolveHeroPhones(configured: HeroPhone[]): HeroPhone[] {
  const phones = configured.slice(0, HERO_SLOT_COUNT)
  return phones.length > 0 ? phones : HERO_PLACEHOLDERS
}
