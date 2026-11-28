import Catalogue, { type CatalogueFilter } from '../components/Catalogue'
import { useCatalogue } from '../data/CatalogueContext'
import './Accessories.css'

/** Value of the product specification with this label ('' when the product does not have it). The label must match the spec label stored with the product. */
const spec = (label: string) => (p: { specs: { label: string; value: string }[] }) =>
  p.specs.find((s) => s.label === label)?.value ?? ''

/** Only filters that have at least two different values in the data are shown. */
const filters: CatalogueFilter[] = [
  { id: 'type', label: 'Accessory Type', allLabel: 'All Types', get: spec('Type') },
  { id: 'compat', label: 'Compatibility', allLabel: 'All Devices', get: spec('Compatibility') },
  { id: 'connector', label: 'Connector', allLabel: 'All Connectors', get: spec('Connector') },
]

export default function Accessories() {
  const { accessoryProducts } = useCatalogue()
  return (
    <Catalogue
      title="Accessories"
      intro="Discover Apple accessories designed to complement your devices."
      products={accessoryProducts}
      filters={filters}
      returnTo="/store/accessories"
      searchLabel="Search accessories by name, type or compatibility"
      emptyText="Accessories are coming soon."
      className="cat-accessories"
    />
  )
}
