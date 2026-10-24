import {
  ENQUIRY_RANGE_ID,
  iphoneModels,
  priceRanges,
  typeLabels,
  type ColourFamily,
  type IPhoneModel,
} from '../data/iphones'

export type SortKey = 'newest' | 'price-asc' | 'price-desc'

export interface CatalogueFilters {
  query: string
  year: string
  type: string
  price: string
  colour: ColourFamily | ''
  sort: SortKey
}

/** True only for a real, confirmed LKR amount (null / 0 / NaN are "not confirmed"). */
export const hasPrice = (m: IPhoneModel): m is IPhoneModel & { price: number } =>
  typeof m.price === 'number' && Number.isFinite(m.price) && m.price > 0

const splitWords = (text: string): string[] => text.toLowerCase().split(/[\s-]+/).filter(Boolean)

/** Words a customer can search for: name, year, type, colours, headline and the verified spec lines. */
function searchWords(m: IPhoneModel): string[] {
  return splitWords(
    [
      m.name,
      String(m.year),
      typeLabels[m.type],
      m.headline,
      m.display,
      m.chip,
      m.camera,
      ...m.colours.flatMap((c) => [c.name, c.family]),
    ].join(' '),
  )
}

/**
 * Case-insensitive search. Every typed word must be the START of a word on the card, so "iphone 16" finds the
 * iPhone 16 family but not a phone that merely has an "A16" chip, and partial words ("glac") match while typing.
 */
export function matchesSearch(m: IPhoneModel, query: string): boolean {
  const typed = splitWords(query)
  if (!typed.length) return true
  const words = searchWords(m)
  return typed.every((q) => words.some((w) => w.startsWith(q)))
}

/** Applies every active filter together, then sorts. Price sorting uses the numeric LKR value. */
export function filterAndSort(f: CatalogueFilters, models: IPhoneModel[] = iphoneModels): IPhoneModel[] {
  const range = priceRanges.find((r) => r.id === f.price)
  const list = models.filter((m) => {
    if (f.year && String(m.year) !== f.year) return false
    if (f.type && m.type !== f.type) return false
    if (f.price === ENQUIRY_RANGE_ID && hasPrice(m)) return false
    // a model whose price is unknown can never satisfy a price range (it is not treated as 0)
    if (range && !(hasPrice(m) && range.test(m.price))) return false
    if (f.colour && !m.colours.some((c) => c.family === f.colour)) return false
    return matchesSearch(m, f.query)
  })
  // "Newest First" keeps the agreed catalogue order; price sorts are stable for equal prices.
  const order = (m: IPhoneModel) => models.indexOf(m)
  return [...list].sort((a, b) => {
    if (f.sort === 'newest') return order(a) - order(b)
    // models without a confirmed price always come last, in both directions
    if (!hasPrice(a) && !hasPrice(b)) return order(a) - order(b)
    if (!hasPrice(a)) return 1
    if (!hasPrice(b)) return -1
    return (f.sort === 'price-asc' ? a.price - b.price : b.price - a.price) || order(a) - order(b)
  })
}
