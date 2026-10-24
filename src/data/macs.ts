/**
 * Mac catalogue (/store/mac): the single source for the Mac page.
 *
 * - Names, screen sizes and chips follow Apple's early-2026 MacBook Air (M5) and MacBook Pro (M5 Pro / M5 Max) lineup.
 *   The shop has NOT confirmed this list yet: edit, add or remove entries to match what AFA iPhone Store actually sells.
 * - price: null shows "Price coming soon" and is never treated as 0. Put a confirmed LKR amount here when you have one.
 * - colours: leave empty until you have the Supabase image files. Each colour needs a name, a swatch and an image file
 *   name from the product-images bucket (see productImageUrl in ./iphones). With no image the card shows the AFA emblem.
 */
export type MacFamily = 'MacBook Air' | 'MacBook Pro'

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
  price: number | null
  headline: string
  colours: MacColour[]
  detailPath: string
}

export const macModels: MacModel[] = [
  {
    id: 'macbook-air-13-m5',
    name: 'MacBook Air 13-inch M5',
    family: 'MacBook Air',
    screen: '13-inch',
    chip: 'Apple M5',
    price: null,
    headline: 'Powerfully light. M5 inside.',
    colours: [],
    detailPath: '/store/mac/macbook-air-13-m5',
  },
  {
    id: 'macbook-air-15-m5',
    name: 'MacBook Air 15-inch M5',
    family: 'MacBook Air',
    screen: '15-inch',
    chip: 'Apple M5',
    price: null,
    headline: 'A bigger canvas, still light.',
    colours: [],
    detailPath: '/store/mac/macbook-air-15-m5',
  },
  {
    id: 'macbook-pro-14-m5-pro',
    name: 'MacBook Pro 14-inch',
    family: 'MacBook Pro',
    screen: '14-inch',
    chip: 'Apple M5 Pro or M5 Max',
    price: null,
    headline: 'Pro performance in a compact size.',
    colours: [],
    detailPath: '/store/mac/macbook-pro-14',
  },
  {
    id: 'macbook-pro-16-m5-pro',
    name: 'MacBook Pro 16-inch',
    family: 'MacBook Pro',
    screen: '16-inch',
    chip: 'Apple M5 Pro or M5 Max',
    price: null,
    headline: 'The largest display, the most power.',
    colours: [],
    detailPath: '/store/mac/macbook-pro-16',
  },
]
