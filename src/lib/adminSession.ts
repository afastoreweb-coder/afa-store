/**
 * Per-page-load admin security state.
 *
 * Everything here lives in memory only, so a browser refresh (a full page load) always resets it.
 * It never touches the PIN or its Supabase records; the manage-admin-pin Edge Function stays the
 * authority for PIN setup, verification and reset.
 */

interface SessionSigner {
  auth: { signOut(options: { scope: 'local' }): Promise<{ error: { message: string } | null }> }
}

let pinVerifiedThisLogin = false
let reloadCheck: Promise<boolean> | null = null
let reloadCheckDone = false

/** True once the PIN was verified since the last admin password sign-in in this page load. */
export function isPinVerifiedThisLogin(): boolean {
  return pinVerifiedThisLogin
}

export function markPinVerified(): void {
  pinVerifiedThisLogin = true
}

/** Call after every successful admin password sign-in so the PIN page is always shown next. */
export function clearPinVerified(): void {
  pinVerifiedThisLogin = false
}

/**
 * If this page load is a browser refresh, signs out this browser's local Supabase session so the
 * admin must enter the email and password again. Runs once per page load (the browser keeps
 * reporting "reload" for the whole life of the page, so later in-app navigation must not sign out
 * again). Resolves to true only for the callers that start while the refresh sign-out is running.
 */
export function enforceReloginAfterRefresh(supabase: SessionSigner): Promise<boolean> {
  if (reloadCheckDone) return Promise.resolve(false)

  if (!reloadCheck) {
    reloadCheck = (async () => {
      const entry = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined
      if (entry?.type !== 'reload') return false

      pinVerifiedThisLogin = false
      const { error } = await supabase.auth.signOut({ scope: 'local' })
      if (error) console.error('Could not clear admin session after refresh:', error.message)
      return true
    })().finally(() => {
      reloadCheckDone = true
    })
  }

  return reloadCheck
}
