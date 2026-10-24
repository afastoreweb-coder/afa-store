import Catalogue, { type CatalogueFilter } from '../components/Catalogue'
import { allProducts, CATEGORY_LINK } from '../data/products'

const filters: CatalogueFilter[] = [
  { id: 'kind', label: 'Category', get: (p) => CATEGORY_LINK[p.kind].label },
  { id: 'family', label: 'Model', get: (p) => p.family },
]

export default function AllProducts() {
  return (
    <Catalogue
      title="All products"
      intro="Every iPhone and Mac in one place."
      products={allProducts}
      filters={filters}
      returnTo="/store"
      searchLabel="Search all products"
      emptyText="Products are coming soon."
    />
  )
}
