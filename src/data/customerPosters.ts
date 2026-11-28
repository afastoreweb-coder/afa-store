import { requireSupabase } from '../lib/supabase'

export const CUSTOMER_POSTER_BUCKET = 'customer-posters'
const TABLE = 'homepage_customer_posters'

export const REVIEW_NAME_MAX = 80
export const REVIEW_TEXT_MAX = 600

export interface CustomerPoster {
  id: string
  image_path: string
  display_order: number
  is_published: boolean
  created_at: string
  updated_at: string
  image_url: string
  /** Real customer details entered by the owner. null = not entered (nothing is invented for the public site). */
  customer_name: string | null
  review_text: string | null
  rating: number | null
}

/** What the admin enters next to the poster image. */
export interface CustomerDetails {
  customer_name: string
  review_text: string
  /** 1-5, or null when no rating was given */
  rating: number | null
}

export const EMPTY_CUSTOMER_DETAILS: CustomerDetails = { customer_name: '', review_text: '', rating: null }

/** Returns a user-readable problem, or null when the details can be saved. */
export function validateCustomerDetails(d: CustomerDetails): string | null {
  if (d.customer_name.trim().length > REVIEW_NAME_MAX) return `Customer name must be ${REVIEW_NAME_MAX} characters or fewer.`
  if (d.review_text.trim().length > REVIEW_TEXT_MAX) return `Review must be ${REVIEW_TEXT_MAX} characters or fewer.`
  if (d.rating !== null && (!Number.isInteger(d.rating) || d.rating < 1 || d.rating > 5)) return 'Rating must be a whole number from 1 to 5.'
  return null
}

const LEGACY_COLUMNS = 'id,image_path,display_order,is_published,created_at,updated_at'
const COLUMNS = `${LEGACY_COLUMNS},customer_name,review_text,rating`

type Row = Omit<CustomerPoster, 'image_url' | 'customer_name' | 'review_text' | 'rating'> &
  Partial<Pick<CustomerPoster, 'customer_name' | 'review_text' | 'rating'>>

function toPoster(row: Row): CustomerPoster {
  const { data } = requireSupabase().storage.from(CUSTOMER_POSTER_BUCKET).getPublicUrl(row.image_path)
  return {
    ...row,
    image_url: data.publicUrl,
    customer_name: row.customer_name ?? null,
    review_text: row.review_text ?? null,
    rating: row.rating ?? null,
  }
}

/** True when the database has not had migration 202611200002_happy_customer_reviews.sql applied yet. */
export function isMissingReviewColumns(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false
  return error.code === '42703' || error.code === 'PGRST204' ||
    /(customer_name|review_text|rating)/i.test(error.message ?? '') && /column|schema cache/i.test(error.message ?? '')
}

async function selectPosters(publishedOnly: boolean): Promise<CustomerPoster[]> {
  const supabase = requireSupabase()
  const run = (columns: string) => {
    let query = supabase.from(TABLE).select(columns)
    if (publishedOnly) query = query.eq('is_published', true)
    return query.order('display_order', { ascending: true }).order('created_at', { ascending: true })
  }
  let result = await run(COLUMNS)
  // Before the review migration is applied the homepage keeps working with the poster images alone.
  if (result.error && isMissingReviewColumns(result.error)) result = await run(LEGACY_COLUMNS)
  if (result.error) throw result.error
  return ((result.data ?? []) as unknown as Row[]).map(toPoster)
}

export const listPublishedCustomerPosters = (): Promise<CustomerPoster[]> => selectPosters(true)
export const listAllCustomerPosters = (): Promise<CustomerPoster[]> => selectPosters(false)

const clean = (d: CustomerDetails) => ({
  customer_name: d.customer_name.trim() || null,
  review_text: d.review_text.trim() || null,
  rating: d.rating,
})

export async function uploadCustomerPoster(file: File, details: CustomerDetails = EMPTY_CUSTOMER_DETAILS): Promise<void> {
  const problem = validateCustomerDetails(details)
  if (problem) throw new Error(problem)
  const supabase = requireSupabase()
  const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg'
  const path = `${crypto.randomUUID()}.${ext}`
  const { error: uploadError } = await supabase.storage.from(CUSTOMER_POSTER_BUCKET).upload(path, file, {
    cacheControl: '3600', upsert: false, contentType: file.type,
  })
  if (uploadError) throw uploadError
  const { data: last } = await supabase.from(TABLE).select('display_order').order('display_order', { ascending: false }).limit(1).maybeSingle()
  const { error } = await supabase.from(TABLE).insert({
    image_path: path, display_order: (last?.display_order ?? -1) + 1, is_published: false, ...clean(details),
  })
  if (error) {
    await supabase.storage.from(CUSTOMER_POSTER_BUCKET).remove([path])
    throw isMissingReviewColumns(error)
      ? new Error('Customer name, review and rating need migration 202611200002_happy_customer_reviews.sql to be applied in Supabase first.')
      : error
  }
}

export async function replaceCustomerPoster(id: string, oldPath: string, file: File): Promise<void> {
  const supabase = requireSupabase()
  const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg'
  const path = `${crypto.randomUUID()}.${ext}`
  const { error: uploadError } = await supabase.storage.from(CUSTOMER_POSTER_BUCKET).upload(path, file, { cacheControl: '3600', upsert: false, contentType: file.type })
  if (uploadError) throw uploadError
  const { error } = await supabase.from(TABLE).update({ image_path: path }).eq('id', id)
  if (error) { await supabase.storage.from(CUSTOMER_POSTER_BUCKET).remove([path]); throw error }
  if (oldPath) await supabase.storage.from(CUSTOMER_POSTER_BUCKET).remove([oldPath])
}

export async function updateCustomerPoster(id: string, patch: Partial<Pick<CustomerPoster, 'display_order' | 'is_published'>>): Promise<void> {
  const { error } = await requireSupabase().from(TABLE).update(patch).eq('id', id)
  if (error) throw error
}

/** Edit the customer name, review text and rating of an existing poster. */
export async function updateCustomerDetails(id: string, details: CustomerDetails): Promise<void> {
  const problem = validateCustomerDetails(details)
  if (problem) throw new Error(problem)
  const { data, error } = await requireSupabase().from(TABLE).update(clean(details)).eq('id', id).select('id')
  if (error) {
    throw isMissingReviewColumns(error)
      ? new Error('Customer name, review and rating need migration 202611200002_happy_customer_reviews.sql to be applied in Supabase first.')
      : error
  }
  if (!data || data.length !== 1) throw new Error('The poster could not be updated. It may have been removed, or this account may not have permission.')
}

export async function deleteCustomerPoster(id: string, path: string): Promise<void> {
  const supabase = requireSupabase()
  const { error } = await supabase.from(TABLE).delete().eq('id', id)
  if (error) throw error
  if (path) {
    const { error: storageError } = await supabase.storage.from(CUSTOMER_POSTER_BUCKET).remove([path])
    if (storageError) console.error('Poster row deleted, but storage cleanup failed:', storageError.message)
  }
}
