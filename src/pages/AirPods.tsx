import Catalogue, { type CatalogueFilter } from '../components/Catalogue'
import { useCatalogue } from '../data/CatalogueContext'
import './AirPods.css'

/** Value of the product specification with this label ('' when the product does not have it). The label must match the spec label stored with the product. */
const spec = (label: string) => (p: { specs: { label: string; value: string }[] }) =>
  p.specs.find((s) => s.label === label)?.value ?? ''

/** Only filters that have at least two different values in the data are shown. */
const filters: CatalogueFilter[] = [
  { id: 'family', label: 'Model', allLabel: 'All Models', get: (p) => p.family },
  { id: 'features', label: 'Features', allLabel: 'All Features', get: spec('Noise control') },
  { id: 'connector', label: 'Connectivity', allLabel: 'All Connectivity', get: spec('Connector') },
]

export default function AirPods() {
  const { airpodsProducts } = useCatalogue()
  return (
    <Catalogue
      title="AirPods"
      intro="Immersive sound. All-day comfort. Choose from the latest AirPods models. Filter by model, features or price and order on WhatsApp."
      products={airpodsProducts}
      filters={filters}
      returnTo="/store/airpods"
      searchLabel="Search AirPods model or feature"
      emptyText="AirPods are coming soon."
      className="cat-airpods"
    />
  )
}
