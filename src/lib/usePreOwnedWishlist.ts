import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { rememberWishlistIntent, useWishlist } from './wishlist'

/**
 * Wishlist hook for pre-owned phones. Uses the same storage and sign-in flow as every other product, keyed by the pre-owned
 * product id. Guests are sent to the login page and brought back to `returnTo`, where the save is completed.
 */
export function usePreOwnedWishlist(returnTo: string) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const { ids, toggle } = useWishlist(user?.id ?? null)
  return {
    isSaved: (id: string) => ids.includes(id),
    toggleSave: (id: string) => {
      if (!user) {
        rememberWishlistIntent(id, returnTo)
        navigate('/login')
        return
      }
      toggle(id)
    },
  }
}
