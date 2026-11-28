import Catalogue, { type CatalogueFilter } from '../components/Catalogue'
import { useCatalogue } from '../data/CatalogueContext'
import './AppleWatch.css'

/** Value of the product specification with this label ('' when the product does not have it). The label must match the spec label stored with the product. */
const spec = (label: string) => (p: { specs: { label: string; value: string }[] }) =>
  p.specs.find((s) => s.label === label)?.value ?? ''

/** Only filters that have at least two different values in the data are shown. */
const filters: CatalogueFilter[] = [
  { id: 'family', label: 'Model', allLabel: 'All Models', get: (p) => p.family },
  { id: 'case', label: 'Case Size', allLabel: 'All Sizes', get: spec('Case size') },
  { id: 'connectivity', label: 'Connectivity', allLabel: 'All Connectivity', get: spec('Connectivity') },
]

export default function AppleWatch() {
  const { watchProducts } = useCatalogue()
  return (
    <Catalogue
      title="Apple Watch"
      intro="Stay active. Stay connected. Explore the latest Apple Watch models. Filter by model, case size, connectivity or price and order on WhatsApp."
      products={watchProducts}
      filters={filters}
      returnTo="/store/apple-watch"
      searchLabel="Search Apple Watch model, size or feature"
      emptyText="Apple Watch models are coming soon."
      className="cat-watch"
    />
  )
}
