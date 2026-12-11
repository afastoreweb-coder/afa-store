import { Cpu, FileText } from 'lucide-react'
import { useMemo } from 'react'
import type { Product } from '../../../data/products'
import { detailHighlights, detailSpecList, specColumns, specIcon } from '../../../lib/productDetail'
import type { ProductDraft } from '../../types/products'

const KIND: Record<ProductDraft['category'], Product['kind']> = {
  iPhone: 'iphone', Mac: 'mac', iPad: 'ipad', 'Apple Watch': 'watch', AirPods: 'airpods', Accessories: 'accessory',
}

/** Live preview of the Description, Highlights and Specifications blocks, built with the same helpers as the public page. */
export default function ProductPreview({ draft }: { draft: ProductDraft }) {
  const view = useMemo(() => {
    const visibleHighlights = draft.highlights.filter((h) => h.visible && h.title.trim()).map((h) => ({ title: h.title, text: h.text, icon: h.icon }))
    const product: Product = {
      id: 'preview', kind: KIND[draft.category], name: draft.name, subtitle: '', price: null, family: draft.category, colours: [],
      specs: [], detailPath: '',
      detailSpecs: draft.specs.filter((s) => s.visible && s.value.trim()).map((s) => ({ label: s.label, value: s.value })),
      // Same rule as the storefront: highlights only "exist" when some were entered.
      highlights: draft.highlights.some((h) => h.title.trim()) ? visibleHighlights : undefined,
    }
    const specs = detailSpecList(product)
    return { specs, highlights: detailHighlights(product, specs), description: draft.full_description.trim() }
  }, [draft.category, draft.name, draft.specs, draft.highlights, draft.full_description])

  const kind = KIND[draft.category]
  const empty = !view.description && view.specs.length === 0 && view.highlights.length === 0
  return (
    <div className="adm-preview" aria-live="polite">
      {empty && <p className="adm-form-hint">Nothing to show yet. Add a description, specifications or highlights above.</p>}
      {view.highlights.length > 0 && (
        <ul className="adm-pv-highlights">
          {view.highlights.map((h, i) => (
            <li key={`${h.title}|${i}`}>
              <span aria-hidden="true"><h.icon size={22} strokeWidth={1.5} /></span>
              <div><strong>{h.title}</strong>{h.text && <small>{h.text}</small>}</div>
            </li>
          ))}
        </ul>
      )}
      {view.description && (
        <section className="adm-pv-card"><h4><FileText size={18} /> Description</h4><p>{view.description}</p></section>
      )}
      {view.specs.length > 0 && (
        <section className="adm-pv-card">
          <h4><Cpu size={18} /> Specifications</h4>
          <ul className="adm-pv-specs" style={{ ['--cols' as string]: specColumns(view.specs.length) }}>
            {view.specs.map((s) => {
              const Icon = specIcon(s.label, kind)
              return <li key={s.label}><Icon size={22} strokeWidth={1.4} aria-hidden="true" /><div><span>{s.label}</span><b>{s.value}</b></div></li>
            })}
          </ul>
        </section>
      )}
    </div>
  )
}
