import { SPEC_CATEGORY_UI, type SpecCategoryUI, type SpecNote, type SpecRow, type SpecStatus } from '../data/iphoneSpecs'
import type { ProductSpecsRecord } from './productSpecs'
import { buildCategory } from './specsFromJson'

/**
 * Turns the product_specs rows of the selected products into one aligned comparison model.
 * It reuses buildCategory() (the Specifications section's own JSON -> rows logic), so there is no second spec system.
 */

export interface CompareCell { missing: boolean; row: SpecRow | null; sig: string | null }
export interface CompareRow {
  key: string
  label: string
  cells: CompareCell[]
  /** at least two products have a known value and those values differ (missing values never count) */
  diff: boolean
}
export interface CompareCategory { ui: SpecCategoryUI; rows: CompareRow[]; diffCount: number; notes: SpecNote[] }

const STATUS_TEXT: Record<SpecStatus, string> = { included: 'Included', 'not-included': 'Not included', 'sold-separately': 'Sold separately' }

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').replace(/[\s.;,]+$/, '').trim()

/** Flat objects (e.g. dimensions) become one row per field so every field can be compared on its own. */
function flatten(row: SpecRow): SpecRow[] {
  if (!row.grid?.length) return [row]
  return row.grid.map((g) => {
    const missing = !g.value || g.value === 'Not available'
    return { label: `${row.label} · ${g.label}`, value: missing ? undefined : g.value, missing }
  })
}

function signature(row: SpecRow): string | null {
  if (row.missing) return null
  const parts = [
    row.status ? STATUS_TEXT[row.status] : '',
    row.value ?? '',
    row.detail ?? '',
    row.chips ? [...row.chips].map(norm).sort().join(', ') : '',
    row.lines ? row.lines.map(norm).join(' | ') : '',
  ].map((p, i) => (i === 3 || i === 4 ? p : norm(p))).filter(Boolean)
  const sig = parts.join(' — ')
  return sig && sig !== 'not available' ? sig : null
}

export function buildCompareModel(records: Array<ProductSpecsRecord | null>): CompareCategory[] {
  return SPEC_CATEGORY_UI.map((ui) => {
    const perProduct = records.map((rec) => {
      const map = new Map<string, SpecRow>()
      const notes: SpecNote[] = []
      if (!rec) return { map, notes }
      const cat = buildCategory(ui, rec.fields[ui.dbField])
      if (!cat.available) return { map, notes }
      const seen = new Map<string, number>()
      for (const r of cat.rows.flatMap(flatten)) {
        const base = norm(r.label)
        const n = (seen.get(base) ?? 0) + 1
        seen.set(base, n)
        map.set(n === 1 ? base : `${base} #${n}`, { ...r, label: n === 1 ? r.label : `${r.label} (${n})` })
      }
      notes.push(...cat.notes)
      return { map, notes }
    })

    const keys: string[] = []
    for (const p of perProduct) for (const k of p.map.keys()) if (!keys.includes(k)) keys.push(k)

    const rows: CompareRow[] = keys.map((key) => {
      const cells = perProduct.map((p): CompareCell => {
        const row = p.map.get(key) ?? null
        const sig = row ? signature(row) : null
        return { missing: sig === null, row, sig }
      })
      const known = cells.map((c) => c.sig).filter((s): s is string => s !== null)
      const label = cells.find((c) => c.row)?.row?.label ?? key
      return { key, label, cells, diff: known.length >= 2 && new Set(known).size > 1 }
    })

    if (!rows.length) {   // nothing in the database for this category: one honest "Not available" row
      rows.push({ key: '__none', label: 'Specifications', diff: false, cells: records.map(() => ({ missing: true, row: null, sig: null })) })
    }

    const noteSeen = new Set<string>()
    const notes = perProduct.flatMap((p) => p.notes).filter((n) => (noteSeen.has(n.text) ? false : (noteSeen.add(n.text), true)))
    return { ui, rows, diffCount: rows.filter((r) => r.diff).length, notes }
  })
}
