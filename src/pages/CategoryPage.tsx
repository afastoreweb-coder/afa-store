import Catalogue, { type CatalogueFilter } from '../components/Catalogue'
import type { Product } from '../data/products'

const filters: CatalogueFilter[] = [{ id: 'family', label: 'Model', get: (p) => p.family }]

interface Props {
  title: string
  intro: string
  products: Product[]
  returnTo: string
  searchLabel: string
}

/** iPad, Apple Watch, AirPods and Accessories: the shared catalogue layout. Shows an empty state until real products are added. */
export default function CategoryPage({ title, intro, products, returnTo, searchLabel }: Props) {
  return (
    <Catalogue
      title={title}
      intro={intro}
      products={products}
      filters={filters}
      returnTo={returnTo}
      searchLabel={searchLabel}
      emptyText={`${title} products are coming soon. Check back later or message us on WhatsApp.`}
    />
  )
}
