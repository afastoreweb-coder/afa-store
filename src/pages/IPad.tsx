import Catalogue, { type CatalogueFilter } from '../components/Catalogue'
import { useCatalogue } from '../data/CatalogueContext'
import './IPad.css'

/** Value of the product specification with this label ('' when the product does not have it). The label must match the spec label stored with the product. */
const spec = (label: string) => (p: { specs: { label: string; value: string }[] }) =>
  p.specs.find((s) => s.label === label)?.value ?? ''

/** Only filters that have at least two different values in the data are shown. */
const filters: CatalogueFilter[] = [
  { id: 'family', label: 'Model', allLabel: 'All Models', get: (p) => p.family },
  { id: 'screen', label: 'Screen Size', allLabel: 'All Sizes', get: spec('Screen size') },
  { id: 'storage', label: 'Storage', allLabel: 'All Storage', get: spec('Storage') },
]

export default function IPad() {
  const { ipadProducts } = useCatalogue()
  return (
    <Catalogue
      title="iPad"
      intro="Explore iPad models designed for creativity, productivity, study and entertainment."
      products={ipadProducts}
      filters={filters}
      returnTo="/store/ipad"
      searchLabel="Search iPad model, chip or feature"
      emptyText="iPad models are coming soon."
      className="cat-ipad"
    />
  )
}
