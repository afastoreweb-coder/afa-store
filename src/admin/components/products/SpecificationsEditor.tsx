import { ArrowDown, ArrowUp, Eye, EyeOff, Plus, Sparkles, Trash2 } from 'lucide-react'
import { fieldLabel, SPEC_FIELDS } from '../../lib/specFields'
import { newKey } from '../../types/products'
import type { ProductCategory, SpecDraft } from '../../types/products'

interface Props {
  category: ProductCategory
  items: SpecDraft[]
  onChange: (items: SpecDraft[]) => void
}

/** Free-form, ordered specification rows. Any product can have any rows; hidden or empty rows never reach the public page. */
export default function SpecificationsEditor({ category, items, onChange }: Props) {
  const patch = (key: string, change: Partial<SpecDraft>) => onChange(items.map((i) => (i.key === key ? { ...i, ...change } : i)))
  const move = (index: number, to: number) => {
    if (to < 0 || to >= items.length) return
    const next = [...items]
    const [item] = next.splice(index, 1)
    next.splice(to, 0, item)
    onChange(next)
  }
  const add = (label = '', ref?: SpecDraft['ref']) => onChange([...items, { key: newKey(), label, value: '', visible: true, ref }])

  const suggestions = SPEC_FIELDS[category].filter((f) => !items.some((i) => i.label.trim().toLowerCase() === fieldLabel(f).toLowerCase()))

  return (
    <div className="adm-spec-editor">
      <div className="adm-spec-head" aria-hidden="true"><span>Specification</span><span>Value</span><span>Public</span><span /></div>
      {items.length === 0 && <p className="adm-form-hint">No specifications yet. Add your own rows or pick from the suggestions below.</p>}
      {items.map((item, i) => (
        <div className={`adm-spec-row${item.visible ? '' : ' is-hidden'}`} key={item.key}>
          <input aria-label="Specification name" value={item.label} onChange={(e) => patch(item.key, { label: e.target.value })} placeholder="e.g. Display" />
          <input aria-label="Specification value" value={item.value} onChange={(e) => patch(item.key, { value: e.target.value })} placeholder="e.g. 6.9-inch Super Retina XDR" />
          <button
            type="button" className={`adm-vis-btn${item.visible ? ' on' : ''}`} aria-pressed={item.visible}
            aria-label={item.visible ? 'Shown on the website. Click to hide' : 'Hidden from the website. Click to show'}
            title={item.visible ? 'Shown on the website' : 'Hidden from the website'}
            onClick={() => patch(item.key, { visible: !item.visible })}
          >{item.visible ? <Eye size={16} /> : <EyeOff size={16} />}<span>{item.visible ? 'Yes' : 'No'}</span></button>
          <div className="adm-row-tools">
            <button type="button" aria-label="Move up" title="Move up" disabled={i === 0} onClick={() => move(i, i - 1)}><ArrowUp size={15} /></button>
            <button type="button" aria-label="Move down" title="Move down" disabled={i === items.length - 1} onClick={() => move(i, i + 1)}><ArrowDown size={15} /></button>
            <button type="button" className="danger" aria-label="Delete specification" title="Delete" onClick={() => onChange(items.filter((x) => x.key !== item.key))}><Trash2 size={15} /></button>
          </div>
        </div>
      ))}
      <button type="button" className="adm-link-btn" onClick={() => add()}><Plus size={16} /> Add specification</button>
      {suggestions.length > 0 && (
        <div className="adm-suggest">
          <span><Sparkles size={14} /> Suggested for {category}</span>
          {suggestions.map((f) => (
            <button type="button" key={f.key} onClick={() => add(fieldLabel(f), { group: f.group, key: f.key })}>+ {fieldLabel(f)}</button>
          ))}
        </div>
      )}
      <p className="adm-form-hint">Rows switched off, or with an empty value, are not shown on the product page. Storage options from the variants are added automatically.</p>
    </div>
  )
}
