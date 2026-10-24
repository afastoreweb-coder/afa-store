import type { SpecCategory, SpecCategoryUI, SpecNote, SpecRow, SpecStatus } from '../data/iphoneSpecs'

/**
 * Turns the JSONB saved in one `product_specs` column into readable rows for the detail panel.
 * It is deliberately flexible, so you can change the JSON without touching React:
 *   - { "screen_size": "6.9 inches" }                        -> label "Screen size", bold value
 *   - { "resolution": { "value": "2868 x 1320", "detail": "at 460 ppi" } } -> bold value + soft detail
 *   - { "capacities": ["256GB", "512GB"] }                   -> chips
 *   - { "dimensions": { "height": "163.4 mm", "width": "78.0 mm" } } -> small grid
 *   - { "rows": [{ "label": "...", "value": "...", "detail": "..." }] } or a plain array of those
 *   - keys ending in note / notes / disclaimer / warning(s) -> glass notes (warning keys are amber)
 *   - in "In the Box": included / not_included / sold_separately arrays -> labelled pills
 *   - "subtitle" replaces the default line under the title; "order": ["key1","key2"] sets the row order
 * Empty values show "Not available". Nothing is ever invented.
 *
 * Note: Postgres JSONB does not keep key order. Use an "order" array, or a list of rows, to control it.
 */

const META_KEYS = new Set([
  'title', 'subtitle', 'description', 'summary', 'icon', 'verified', 'source', 'id',
  'created_at', 'updated_at', 'product_id', 'order', '_order', 'rows', 'items', 'specs', 'specifications',
])

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isPrim = (v: unknown): v is string | number | boolean => ['string', 'number', 'boolean'].includes(typeof v)
const str = (v: string | number | boolean): string => (typeof v === 'boolean' ? (v ? 'Yes' : 'No') : String(v).trim())
const empty = (v: unknown) => v === null || v === undefined || (typeof v === 'string' && v.trim() === '')

function humanize(key: string): string {
  const s = key.replace(/[_-]+/g, ' ').replace(/([a-z0-9])([A-Z])/g, '$1 $2').trim().toLowerCase()
  return s.charAt(0).toUpperCase() + s.slice(1)
}

const isNoteKey = (k: string) => /(^|_)(notes?|disclaimers?|warnings?)$/i.test(k)

function statusFor(key: string): SpecStatus | null {
  const k = key.toLowerCase().replace(/[^a-z]+/g, '_')
  if (['included', 'included_items', 'in_the_box', 'in_box', 'whats_included'].includes(k)) return 'included'
  if (['not_included', 'excluded', 'not_in_box', 'missing_items'].includes(k)) return 'not-included'
  if (['sold_separately', 'accessories_sold_separately', 'optional_accessories', 'available_separately'].includes(k)) return 'sold-separately'
  return null
}

function orderedEntries(o: Record<string, unknown>): Array<[string, unknown]> {
  const order = Array.isArray(o.order) ? o.order : Array.isArray(o._order) ? o._order : null
  const entries = Object.entries(o).filter(([k]) => !META_KEYS.has(k))
  if (!order) return entries
  const pos = (k: string) => { const i = order.indexOf(k); return i === -1 ? order.length : i }
  return [...entries].sort((a, b) => pos(a[0]) - pos(b[0]))
}

function notesFrom(key: string, v: unknown): SpecNote[] {
  const tone: SpecNote['tone'] = /warning/i.test(key) ? 'warning' : 'info'
  const items = Array.isArray(v) ? v : [v]
  return items.filter((x): x is string | number => typeof x === 'string' || typeof x === 'number')
    .map((x) => String(x).trim()).filter(Boolean).map((text) => ({ tone, text }))
}

function summarize(item: unknown): string {
  if (isPrim(item)) return str(item)
  if (isObj(item)) {
    const label = item.label ?? item.name ?? item.title
    const value = item.value ?? item.detail ?? item.description
    if (isPrim(label) && isPrim(value)) return `${str(label)}: ${str(value)}`
    return Object.values(item).filter(isPrim).map(str).join(', ')
  }
  return ''
}

function valueWithUnit(o: Record<string, unknown>): string {
  const v = isPrim(o.value) ? str(o.value) : ''
  return o.unit && isPrim(o.unit) && v ? `${v} ${str(o.unit)}` : v
}

function rowFromListItem(item: unknown): SpecRow | null {
  if (isPrim(item)) return { label: 'Details', value: str(item) }
  if (!isObj(item)) return null
  const labelRaw = item.label ?? item.name ?? item.title ?? item.key
  const label = isPrim(labelRaw) ? str(labelRaw) : 'Details'
  const detailRaw = item.detail ?? item.description ?? item.note
  const detail = isPrim(detailRaw) ? str(detailRaw) : undefined
  if (Array.isArray(item.chips) || Array.isArray(item.values)) {
    const list = (Array.isArray(item.chips) ? item.chips : (item.values as unknown[])).filter(isPrim).map(str)
    return { label, chips: list, detail }
  }
  const value = valueWithUnit(item)
  if (!value && !detail) return { label, missing: true }
  return { label, value: value || undefined, detail }
}

function statusRows(v: unknown, status: SpecStatus): SpecRow[] {
  if (Array.isArray(v)) {
    return v.map((it): SpecRow | null => {
      if (isPrim(it)) return { label: str(it), status }
      if (isObj(it)) {
        const r = rowFromListItem(it)
        return r ? { ...r, status } : null
      }
      return null
    }).filter((r): r is SpecRow => r !== null)
  }
  if (isPrim(v)) return [{ label: 'Items', value: str(v), status }]
  return []
}

function rowsFor(label: string, val: unknown, boxMode: boolean): SpecRow[] {
  if (empty(val)) return [{ label, missing: true }]
  if (typeof val === 'boolean') return [boxMode ? { label, status: val ? 'included' : 'not-included' } : { label, value: val ? 'Yes' : 'No' }]
  if (isPrim(val)) {
    const s = str(val)
    return [s.length > 90 ? { label, detail: s } : { label, value: s }]   // long sentences read better as normal text
  }
  if (Array.isArray(val)) {
    if (!val.length) return [{ label, missing: true }]
    if (val.every(isPrim)) {
      const items = val.map(str)
      return [items.every((s) => s.length <= 40) ? { label, chips: items } : { label, lines: items }]
    }
    return [{ label, lines: val.map(summarize).filter(Boolean) }]
  }
  if (isObj(val)) {
    if ('value' in val && (isPrim(val.value) || val.value === null)) {
      const detailRaw = val.detail ?? val.description ?? val.note
      const value = valueWithUnit(val)
      if (!value) return [{ label, missing: true }]
      return [{ label, value, detail: isPrim(detailRaw) ? str(detailRaw) : undefined }]
    }
    const entries = orderedEntries(val)
    if (!entries.length) return [{ label, missing: true }]
    if (entries.length <= 8 && entries.every(([, v]) => isPrim(v) || v === null)) {
      return [{ label, grid: entries.map(([k, v]) => ({ label: humanize(k), value: empty(v) ? 'Not available' : str(v as string | number | boolean) })) }]
    }
    return entries.flatMap(([k, v]) => rowsFor(`${label} · ${humanize(k)}`, v, boxMode))
  }
  return [{ label, missing: true }]
}

/** Combines the fixed UI info of a category with whatever the database holds for it. */
export function buildCategory(ui: SpecCategoryUI, raw: unknown): SpecCategory {
  let data = raw
  if (typeof data === 'string') {
    try { data = JSON.parse(data) } catch { /* plain text: handled below */ }
  }
  const noData = (): SpecCategory => ({ ...ui, rows: [{ label: 'Specifications', missing: true }], notes: [], available: false })
  if (empty(data) || (Array.isArray(data) && !data.length) || (isObj(data) && !Object.keys(data).length)) return noData()

  const boxMode = ui.dbField === 'in_the_box'
  const rows: SpecRow[] = []
  const notes: SpecNote[] = []
  let subtitle = ui.subtitle

  if (Array.isArray(data)) {
    for (const it of data) { const r = rowFromListItem(it); if (r) rows.push(r) }
  } else if (isObj(data)) {
    if (typeof data.subtitle === 'string' && data.subtitle.trim()) subtitle = data.subtitle.trim()
    const list = data.rows ?? data.items ?? data.specs ?? data.specifications
    if (Array.isArray(list)) for (const it of list) { const r = rowFromListItem(it); if (r) rows.push(r) }
    for (const [k, v] of orderedEntries(data)) {
      if (isNoteKey(k)) { notes.push(...notesFrom(k, v)); continue }
      const st = statusFor(k)
      if (st && (Array.isArray(v) || typeof v === 'string')) { rows.push(...statusRows(v, st)); continue }
      rows.push(...rowsFor(humanize(k), v, boxMode))
    }
  } else {
    rows.push(...rowsFor('Details', data, boxMode))
  }
  if (!rows.length) return noData()
  return { ...ui, subtitle, rows, notes, available: true }
}
