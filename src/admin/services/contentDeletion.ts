import { requireSupabase } from '../../lib/supabase'

/**
 * Client for the `admin-delete-content` Edge Function (supabase/functions/admin-delete-content).
 * All permanent deletions (database rows AND Storage files) go through it, so the service-role key never reaches the browser and
 * shared files are never removed. See supabase/migrations/202612100001_admin_synchronized_deletion.sql.
 */

export type DeletableKind = 'product' | 'pre_owned' | 'customer_poster' | 'banner'

export interface FileCounts { removed: number; keptShared: number; skipped: number; missing: number; failed: number }

export interface DeletionResult {
  /** 'cleanup_pending' = the record is gone but some files could not be removed yet; they stay queued and can be retried. */
  status: 'deleted' | 'already_deleted' | 'cleanup_pending'
  name: string
  files: FileCounts
  pending: number
}

const ACTION: Record<DeletableKind, string> = {
  product: 'delete_product',
  pre_owned: 'delete_pre_owned',
  customer_poster: 'delete_customer_poster',
  banner: 'delete_banner',
}

/** In-flight requests by item, so a double click (or two dialogs) can never send the same deletion twice. */
const inFlight = new Map<string, Promise<unknown>>()

async function readError(error: unknown): Promise<string> {
  const ctx = (error as { context?: unknown } | null)?.context
  if (ctx instanceof Response) {
    try {
      const body = (await ctx.clone().json()) as { error?: string }
      if (body?.error) return body.error
    } catch { /* not JSON */ }
  }
  const msg = (error as { message?: string } | null)?.message
  return /Failed to send a request|fetch/i.test(msg ?? '')
    ? 'Could not reach the deletion service. Check your connection (and that the admin-delete-content function is deployed), then try again.'
    : msg || 'The deletion service returned an error.'
}

async function call<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await requireSupabase().functions.invoke('admin-delete-content', { body })
  if (error) throw new Error(await readError(error))
  if (!data || (data as { ok?: boolean }).ok !== true) throw new Error((data as { error?: string } | null)?.error || 'The deletion service returned an unexpected answer.')
  return data as T
}

function once<T>(key: string, work: () => Promise<T>): Promise<T> {
  const running = inFlight.get(key)
  if (running) return running as Promise<T>
  const p = work().finally(() => inFlight.delete(key))
  inFlight.set(key, p)
  return p
}

/** Permanently deletes one record with its dependent rows and (unshared) files. Throws unless the database delete itself succeeded. */
export function deleteContent(kind: DeletableKind, id: string): Promise<DeletionResult> {
  return once(`${kind}:${id}`, () => call<DeletionResult>({ action: ACTION[kind], id }))
}

/**
 * Removes uploaded files that no record references any more (call it AFTER the record was updated so it no longer points at them).
 * Files still used by another product or record are kept automatically. Never throws: a failure is queued server-side and retried.
 */
export async function releaseMedia(refs: { value: string; bucket?: string }[]): Promise<FileCounts | null> {
  const clean = refs.filter((r) => r.value && r.value.trim())
  if (!clean.length) return null
  try {
    const res = await call<{ files: FileCounts }>({ action: 'release_media', refs: clean })
    return res.files
  } catch (e) {
    console.warn('Old media files could not be removed yet; they will be retried.', e)
    return null
  }
}

/** Retries every file whose removal failed earlier. */
export function retryPendingCleanup(): Promise<FileCounts & { pending: number }> {
  return once('retry_cleanup', async () => {
    const res = await call<{ files: FileCounts; pending: number }>({ action: 'retry_cleanup' })
    return { ...res.files, pending: res.pending }
  })
}

/** Plain-language summary of what happened to the files, for the success message. */
export function describeFiles(r: DeletionResult): string {
  const f = r.files
  const parts: string[] = []
  if (f.removed) parts.push(`${f.removed} uploaded file${f.removed === 1 ? '' : 's'} removed from storage`)
  if (f.missing) parts.push(`${f.missing} already missing`)
  if (f.keptShared) parts.push(`${f.keptShared} kept because ${f.keptShared === 1 ? 'it is' : 'they are'} still used by another item`)
  if (f.skipped) parts.push(`${f.skipped} not stored by the dashboard and left untouched`)
  return parts.length ? ` ${parts.join('; ')}.` : ''
}

/** Final user message for a finished deletion. `ok` is false when files are still queued (the record itself is deleted). */
export function deletionMessage(label: string, r: DeletionResult): { ok: boolean; text: string } {
  if (r.status === 'cleanup_pending') {
    return { ok: false, text: `${label} was deleted, but ${r.files.failed || r.pending} file${(r.files.failed || r.pending) === 1 ? '' : 's'} could not be removed from storage yet. They are queued and will be retried automatically the next time something is deleted.${describeFiles(r)}` }
  }
  if (r.status === 'already_deleted') return { ok: true, text: `${label} was already deleted.${describeFiles(r)}` }
  return { ok: true, text: `${label} was deleted.${describeFiles(r)}` }
}
