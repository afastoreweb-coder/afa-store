/**
 * Customer profile storage (first name, last name, phone).
 *
 * Frontend-only phase: Supabase is deliberately disconnected, so nothing is written anywhere yet.
 * The name is still kept on the Firebase account itself (displayName). When the Supabase backend phase
 * starts, implement this one function and key the row by the Firebase UID (`uid`) - nothing else changes.
 *
 * Phone numbers are NOT verified by sign-up. Treat them as unverified contact details.
 */
export interface CustomerProfile {
  firstName: string
  lastName: string
  /** International format, e.g. "+94771234567". Unverified. */
  phone: string
}

export async function saveCustomerProfile(_uid: string, _profile: CustomerProfile): Promise<void> {
  /* intentionally empty until the Supabase profile table exists */
}
