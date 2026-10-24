import { useCallback, useEffect, useState } from 'react'

/**
 * Wishlist for signed-in customers.
 *
 * Saved per account in this browser (localStorage), so it works without touching the database.
 * When a `wishlists` table exists in Supabase, replace the two storage helpers below with queries;
 * the rest of the site keeps using the same hook.
 */
const PENDING_KEY = 'istore.pendingWishlist'
const RETURN_KEY = 'istore.returnTo'

const storageKey = (userId: string) => `istore.wishlist.${userId}`

function read(userId: string): string[] {
  try {
    const raw = localStorage.getItem(storageKey(userId))
    const parsed = raw ? (JSON.parse(raw) as unknown) : []
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

function write(userId: string, ids: string[]) {
  try {
    localStorage.setItem(storageKey(userId), JSON.stringify(ids))
  } catch {
    /* storage unavailable: the heart still reacts for this visit */
  }
}

/** Remember what a guest wanted to save, so it can be done right after they sign in. */
export function rememberWishlistIntent(productId: string, returnTo: string) {
  try {
    sessionStorage.setItem(PENDING_KEY, productId)
    sessionStorage.setItem(RETURN_KEY, returnTo)
  } catch {
    /* ignore */
  }
}

/** Where the login / sign-up page should send the customer afterwards (and forget it). */
export function takeReturnPath(): string | null {
  try {
    const path = sessionStorage.getItem(RETURN_KEY)
    sessionStorage.removeItem(RETURN_KEY)
    return path && path.startsWith('/') ? path : null
  } catch {
    return null
  }
}

function takePendingWishlist(): string | null {
  try {
    const id = sessionStorage.getItem(PENDING_KEY)
    sessionStorage.removeItem(PENDING_KEY)
    return id
  } catch {
    return null
  }
}

export function useWishlist(userId: string | null) {
  const [ids, setIds] = useState<string[]>([])

  // Load this account's list, and finish a save the customer started before signing in.
  useEffect(() => {
    if (!userId) {
      setIds([])
      return
    }
    const list = read(userId)
    const pending = takePendingWishlist()
    if (pending && !list.includes(pending)) {
      list.push(pending)
      write(userId, list)
    }
    setIds(list)
  }, [userId])

  const toggle = useCallback(
    (productId: string) => {
      if (!userId) return
      setIds((current) => {
        const next = current.includes(productId) ? current.filter((x) => x !== productId) : [...current, productId]
        write(userId, next)
        return next
      })
    },
    [userId],
  )

  return { ids, toggle }
}
