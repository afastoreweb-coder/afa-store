import { useLocation } from 'react-router-dom'
import { useCatalogue } from '../data/CatalogueContext'
import NotFound from './NotFound'
import ProductDetail from './ProductDetail'

/** Compare addresses without caring about case, a trailing slash or URL-encoding. */
const clean = (path: string): string => {
  let p = path
  try {
    p = decodeURI(p)
  } catch {
    /* keep the raw path when it is not valid URL-encoding */
  }
  return p.toLowerCase().replace(/\/+$/, '') || '/'
}

/**
 * The single route for every product page (iPhone, Mac, iPad, Apple Watch, AirPods, Accessories).
 * It is the app's last route, so it only runs for addresses no other page claims. The address is matched against each
 * product's own detailPath, so products added later (local data, Supabase, admin dashboard) work without registering a
 * route for them, two products can never create a duplicate route, and anything that matches no product is a real "not found".
 */
export default function ProductRoute() {
  const { pathname } = useLocation()
  const { status, allProducts } = useCatalogue()

  const key = clean(pathname)
  const product = allProducts.find((p) => clean(p.detailPath) === key)

  if (product) return <ProductDetail key={product.id} product={product} />
  // While the catalogue is still loading a product address may not be known yet, so do not flash "not found".
  if (status === 'loading') return <main className="cat-page" aria-busy="true" />
  return <NotFound />
}
