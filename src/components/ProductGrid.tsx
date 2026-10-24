import { useNavigate } from 'react-router-dom'
import ProductCard from './ProductCard'
import { useAuth } from '../context/AuthContext'
import { rememberWishlistIntent, useWishlist } from '../lib/wishlist'
import type { Product } from '../data/products'

/** A grid of ProductCards that handles the wishlist (guests are sent to log in, then come back). */
export default function ProductGrid({ products, returnTo }: { products: Product[]; returnTo: string }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const { ids, toggle } = useWishlist(user?.id ?? null)

  const onSave = (id: string) => {
    if (!user) {
      rememberWishlistIntent(id, returnTo)
      navigate('/login')
      return
    }
    toggle(id)
  }

  return (
    <div className="pc-grid">
      {products.map((p, i) => (
        <ProductCard key={p.id} product={p} eager={i < 3} saved={ids.includes(p.id)} onToggleSave={() => onSave(p.id)} />
      ))}
    </div>
  )
}
