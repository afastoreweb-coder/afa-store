import Catalogue, { type CatalogueFilter } from '../components/Catalogue'
import { useCatalogue } from '../data/CatalogueContext'

const spec = (label: string) => (p: { specs: { label: string; value: string }[] }) =>
  p.specs.find((s) => s.label === label)?.value ?? ''

const filters: CatalogueFilter[] = [
  { id: 'family', label: 'Model', allLabel: 'All Models', get: (p) => p.family },
  { id: 'screen', label: 'Screen Size', allLabel: 'All Sizes', get: spec('Screen size') },
  { id: 'chip', label: 'Chip', allLabel: 'All Chips', get: spec('Chip') },
]

export default function Mac() {
  const { macProducts } = useCatalogue()
  return (
    <Catalogue
      title="Mac"
      intro="MacBook Air and MacBook Pro for study, work and creative projects."
      products={macProducts}
      filters={filters}
      returnTo="/store/mac"
      searchLabel="Search MacBook model, chip or size"
      emptyText="Mac models are coming soon."
    />
  )
}
