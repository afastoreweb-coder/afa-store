import {
  BatteryFull, Camera, Cpu, Database, Droplets, Gem, Headphones, Layers, MemoryStick, Monitor, Plug, Ruler, Smartphone,
  Sparkles, Volume2, Watch, Weight, Wifi, Zap, type LucideIcon,
} from 'lucide-react'
import type { Product, ProductHighlight } from '../data/products'
import { highlightIcon } from './highlightIcons'

/**
 * Helpers for the product detail page. Everything here only reshapes data the shop has already supplied (Supabase
 * `products`, `product_specs`, `product_variants`, `product_colors`); no product text is written in code.
 */

export interface SpecItem { label: string; value: string }

/** Values that mean "the shop has not entered this": never shown. */
const PLACEHOLDER = /(details?\s+soon|coming\s+soon|^not\s+available$|^n\/?a$|^tbc$|^tba$|^[-–—?]+$)/i

const clean = (v: string | null | undefined): string => (v ?? '').replace(/\s+/g, ' ').trim()
const isReal = (v: string) => v !== '' && !PLACEHOLDER.test(v)

/**
 * Published specification rows for the detail page: empty and placeholder values removed, display size + display type
 * merged into one "Display" row, a bare case size given its unit, and each label shown once.
 */
export function detailSpecList(product: Product): SpecItem[] {
  const source = product.detailSpecs && product.detailSpecs.length ? product.detailSpecs : product.specs
  const rows = source.map((s) => ({ label: clean(s.label), value: clean(s.value) })).filter((s) => s.label && isReal(s.value))

  const find = (re: RegExp) => rows.find((r) => re.test(r.label))
  const size = find(/^display size$/i)
  const type = find(/^display type$/i)
  const out: SpecItem[] = []
  for (const r of rows) {
    if (r === size || r === type) {
      if (out.some((o) => o.label === 'Display')) continue
      const sizeText = size ? (/^[\d.]+$/.test(size.value) ? `${size.value}-inch` : size.value) : ''
      out.push({ label: 'Display', value: [sizeText, type?.value].filter(Boolean).join(' ') })
      continue
    }
    if (/^case size$/i.test(r.label) && /^[\d.]+$/.test(r.value)) { out.push({ label: r.label, value: `${r.value} mm` }); continue }
    if (/^screen size$/i.test(r.label) && /^[\d.]+$/.test(r.value)) { out.push({ label: 'Screen size', value: `${r.value}-inch` }); continue }
    out.push(r.label.toLowerCase() === 'rear camera' && !find(/^camera$/i) ? { label: 'Camera', value: r.value } : r)
  }
  const seen = new Set<string>()
  return out.filter((r) => { const k = r.label.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true })
}

/** Spec columns: 1 or 2 specs fill the row, 4 make a tidy 2 x 2, anything else uses 3 columns. */
export const specColumns = (count: number): number => (count <= 2 ? Math.max(count, 1) : count === 4 ? 2 : 3)

const ICONS: [RegExp, LucideIcon][] = [
  [/chip|processor|\bcpu\b|\bsoc\b/i, Cpu],
  [/camera|photo|lens/i, Camera],
  [/battery|playback|talk time|listening/i, BatteryFull],
  [/storage|capacity|disk|ssd/i, Database],
  [/memory|\bram\b/i, MemoryStick],
  [/weight/i, Weight],
  [/water|dust|resist/i, Droplets],
  [/noise|audio|sound|speaker/i, Volume2],
  [/charg|power|output|wattage|connector|\bports?\b|cable/i, Plug],
  [/connect|wi-?fi|bluetooth|wireless|cellular/i, Wifi],
  [/material|design|finish|case material|titanium|aluminium|aluminum/i, Layers],
  [/size|length|height|width|dimension|thickness/i, Ruler],
  [/compat|pencil|accessory|type/i, Gem],
  [/graphics|gpu|performance/i, Zap],
]

/** One consistent icon per kind of spec; display icons follow the product category. */
export function specIcon(label: string, kind: Product['kind']): LucideIcon {
  if (/display|screen|retina/i.test(label)) return kind === 'mac' || kind === 'ipad' ? Monitor : kind === 'watch' ? Watch : Smartphone
  if (/headphone|earbud/i.test(label)) return Headphones
  return ICONS.find(([re]) => re.test(label))?.[1] ?? Sparkles
}

export interface HighlightItem extends Omit<ProductHighlight, 'icon'> { icon: LucideIcon }

/** Order in which published specs are promoted to highlights when the admin has not entered highlights of their own. */
const PRIORITY: RegExp[] = [/chip|processor/i, /camera/i, /battery/i, /display|screen/i, /material|design/i, /storage|memory/i, /connect|noise|water/i]

/**
 * Up to four highlights. Admin-entered highlights win (`products.highlights` / `product_specs.highlights`, each with its own icon);
 * otherwise the strongest published specs are used (value as the title, spec name as the line). An empty list hides the section.
 */
export function detailHighlights(product: Product, specs: SpecItem[]): HighlightItem[] {
  // `highlights` is only set when the admin entered some. Then they (and only they) are shown, even if all are switched off.
  if (product.highlights !== undefined) {
    return product.highlights
      .map((h) => ({ title: clean(h.title), text: clean(h.text) || undefined, icon: h.icon }))
      .filter((h) => isReal(h.title))
      .slice(0, 4)
      .map((h) => ({ title: h.title, text: h.text, icon: highlightIcon(h.icon) ?? specIcon(`${h.title} ${h.text ?? ''}`, product.kind) }))
  }
  const picked: SpecItem[] = []
  for (const re of PRIORITY) {
    const hit = specs.find((s) => re.test(s.label) && !picked.includes(s))
    if (hit) picked.push(hit)
    if (picked.length === 4) break
  }
  for (const s of specs) { if (picked.length >= 4) break; if (!picked.includes(s)) picked.push(s) }
  return picked.map((s) => ({ title: s.value, text: s.label, icon: specIcon(s.label, product.kind) }))
}

/** Gallery pictures: every stored product image and every colour image, each once, in a stable order. */
export function galleryImages(product: Product): string[] {
  const all = [...(product.images ?? []), ...product.colours.map((c) => c.image)]
  return Array.from(new Set(all.filter((s): s is string => typeof s === 'string' && s !== '')))
}
