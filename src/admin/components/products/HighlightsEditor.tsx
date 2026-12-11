import { ArrowDown, ArrowUp, Eye, EyeOff, Plus, Trash2 } from 'lucide-react'
import { HIGHLIGHT_ICONS, highlightIcon } from '../../../lib/highlightIcons'
import { MAX_HIGHLIGHTS } from '../../services/productsService'
import { newKey } from '../../types/products'
import type { HighlightDraft } from '../../types/products'

interface Props {
  items: HighlightDraft[]
  onChange: (items: HighlightDraft[]) => void
}

/** Product-specific highlights (title, short line, icon). They are saved with this product only. */
export default function HighlightsEditor({ items, onChange }: Props) {
  const patch = (key: string, change: Partial<HighlightDraft>) => onChange(items.map((i) => (i.key === key ? { ...i, ...change } : i)))
  const move = (index: number, to: number) => {
    if (to < 0 || to >= items.length) return
    const next = [...items]
    const [item] = next.splice(index, 1)
    next.splice(to, 0, item)
    onChange(next)
  }
  const shown = items.filter((i) => i.visible && i.title.trim()).length

  return (
    <div className="adm-hl-editor">
      {items.length === 0 && <p className="adm-form-hint">No highlights yet. Without any, the website picks the strongest published specifications for this product automatically.</p>}
      {items.map((item, i) => {
        const Icon = highlightIcon(item.icon)
        return (
          <div className={`adm-hl-row${item.visible ? '' : ' is-hidden'}`} key={item.key}>
            <div className="adm-hl-icon" aria-hidden="true">{Icon ? <Icon size={20} /> : <span>Auto</span>}</div>
            <div className="adm-hl-fields">
              <input aria-label="Highlight title" value={item.title} onChange={(e) => patch(item.key, { title: e.target.value })} placeholder="Title, e.g. A18 Pro Chip" />
              <input aria-label="Highlight description" value={item.text} onChange={(e) => patch(item.key, { text: e.target.value })} placeholder="Short line, e.g. Next-gen performance" />
              <select aria-label="Highlight icon" value={item.icon} onChange={(e) => patch(item.key, { icon: e.target.value })}>
                <option value="">Icon: automatic</option>
                {HIGHLIGHT_ICONS.map((o) => <option key={o.name} value={o.name}>{o.label}</option>)}
              </select>
            </div>
            <div className="adm-hl-side">
              <button
                type="button" className={`adm-vis-btn${item.visible ? ' on' : ''}`} aria-pressed={item.visible}
                aria-label={item.visible ? 'Shown on the website. Click to hide' : 'Hidden from the website. Click to show'}
                onClick={() => patch(item.key, { visible: !item.visible })}
              >{item.visible ? <Eye size={16} /> : <EyeOff size={16} />}<span>{item.visible ? 'Yes' : 'No'}</span></button>
              <div className="adm-row-tools">
                <button type="button" aria-label="Move up" title="Move up" disabled={i === 0} onClick={() => move(i, i - 1)}><ArrowUp size={15} /></button>
                <button type="button" aria-label="Move down" title="Move down" disabled={i === items.length - 1} onClick={() => move(i, i + 1)}><ArrowDown size={15} /></button>
                <button type="button" className="danger" aria-label="Delete highlight" title="Delete" onClick={() => onChange(items.filter((x) => x.key !== item.key))}><Trash2 size={15} /></button>
              </div>
            </div>
          </div>
        )
      })}
      <button type="button" className="adm-link-btn" onClick={() => onChange([...items, { key: newKey(), title: '', text: '', icon: '', visible: true }])}><Plus size={16} /> Add highlight</button>
      <p className="adm-form-hint">The product page shows up to {MAX_HIGHLIGHTS} highlights{shown > MAX_HIGHLIGHTS ? ` (${shown} are switched on, so only the first ${MAX_HIGHLIGHTS} appear)` : ''}. Highlights belong to this product only.</p>
    </div>
  )
}
