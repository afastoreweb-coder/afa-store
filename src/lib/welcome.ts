// Remembers (in memory only) that the welcome intro already played during this page load.
// A full page refresh clears it, so the intro plays again on every refresh / new visit.
// Moving between pages inside the site does not replay it.
let welcomed = false

export function wasWelcomed(): boolean {
  return welcomed
}

export function markWelcomed(): void {
  welcomed = true
}

export function resetWelcome(): void {
  welcomed = false
}

/** Removes the black cover from index.html once React has taken over. */
export function hideBootCover(): void {
  document.getElementById('boot')?.remove()
}
