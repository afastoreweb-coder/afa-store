import { Link } from 'react-router-dom'
import ProductGrid from '../components/ProductGrid'
import { useAuth } from '../context/AuthContext'
import { useCatalogue } from '../data/CatalogueContext'
import PreOwnedCard from '../components/PreOwnedCard'
import { usePreOwnedProducts } from '../data/preOwned/preOwnedRepository'
import { useWishlist } from '../lib/wishlist'

export default function Wishlist() {
  const { user } = useAuth()
  const { allProducts } = useCatalogue()
  const { ids, toggle } = useWishlist(user?.id ?? null)
  const saved = allProducts.filter((p) => ids.includes(p.id))
  const { products: preOwnedProducts } = usePreOwnedProducts()
  const savedPreOwned = preOwnedProducts.filter((p) => ids.includes(p.id))

  return (
    <main className="cat-page">
      <header className="cat-head">
        <h1>Wishlist</h1>
        <p>Products you have saved.</p>
      </header>
      {!user ? (
        <div className="cat-empty">
          <p>Log in to save products and see them here.</p>
          <Link to="/login" className="primary-btn">
            Log in
          </Link>
        </div>
      ) : saved.length === 0 && savedPreOwned.length === 0 ? (
        <div className="cat-empty">
          <p>Your wishlist is empty. Tap the heart on a product to save it.</p>
          <Link to="/iphones" className="secondary-btn">
            Browse iPhones
          </Link>
        </div>
      ) : (
        <>
          {saved.length > 0 && <ProductGrid products={saved} returnTo="/wishlist" />}
          {savedPreOwned.length > 0 && (
            <>
              <h2 className="po-wish-title">Pre-Owned iPhones</h2>
              <div className="po-grid">
                {savedPreOwned.map((p) => (
                  <PreOwnedCard key={p.id} product={p} saved onToggleSave={() => toggle(p.id)} />
                ))}
              </div>
            </>
          )}
        </>
      )}
    </main>
  )
}
