// AFA Store: secure content deletion and deferred Supabase Storage cleanup.
// Deploy only after applying and testing the matching SQL migration.
// Existing manage-admin-pin function/schema are read-only dependencies; this file does not modify them.

import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? ''
const ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY') ?? ''
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''

// Allow the production admin site and the local Vite development origin.
const ALLOWED_ORIGINS = new Set([
  'https://admin.afastore.lk',
  'http://localhost:5173',
  'http://localhost:5174',
])

function corsHeaders(origin: string | null): HeadersInit {
  const allowed = origin && ALLOWED_ORIGINS.has(origin)
    ? origin
    : 'https://admin.afastore.lk'

  return {
    'Access-Control-Allow-Origin': allowed,
    'Vary': 'Origin',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cleanup-worker-secret',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
  }
}
const WORKER_SECRET = Deno.env.get('STORAGE_CLEANUP_WORKER_SECRET') || ''

const PRODUCT_BUCKET = Deno.env.get('PRODUCT_IMAGE_BUCKET') || 'product-images'
const VIDEO_BUCKET = Deno.env.get('PRE_OWNED_VIDEO_BUCKET') || 'pre-owned-videos'
const POSTER_BUCKET = Deno.env.get('CUSTOMER_POSTER_BUCKET') || 'customer-posters'
const BUCKETS = new Set([PRODUCT_BUCKET, VIDEO_BUCKET, POSTER_BUCKET])
const PRODUCT_PREFIXES = ['products/', 'pre-owned/', 'homepage-posters/', 'hero/', 'branding/']
const VIDEO_PREFIXES = ['pre-owned/']

type Json = Record<string, unknown>
type Ref = { bucket: string; path: string }
type QueueRow = { id: number; bucket: string; path: string; attempts: number }
type Kind = 'product' | 'pre_owned' | 'customer_poster' | 'banner'

class HttpError extends Error {
  constructor(public status: number, message: string) { super(message) }
}

function reply(req: Request, status: number, body: Json) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders(req.headers.get('Origin')), 'Content-Type': 'application/json' } })
}
const keyOf = (r: Ref) => `${r.bucket}\u0000${r.path}`
const isMissingTable = (e: { code?: string; message?: string }) =>
  e.code === '42P01' || e.code === 'PGRST205' || /does not exist|schema cache/i.test(e.message ?? '')

const SUPABASE_HOST = (() => { try { return new URL(SUPABASE_URL).host } catch { return '' } })()

function parseRef(value: unknown, defaultBucket: string): Ref | null {
  if (typeof value !== 'string') return null
  const raw = value.trim()
  if (!raw || raw.length > 2048 || /[\s\u0000-\u001f]/.test(raw)) return null
  if (/^https?:\/\//i.test(raw)) {
    let u: URL
    try { u = new URL(raw) } catch { return null }
    if (u.host !== SUPABASE_HOST) return null
    const m = u.pathname.match(/^\/storage\/v1\/object\/(?:public|sign|authenticated)\/([^/]+)\/(.+)$/)
    if (!m) return null
    try { return { bucket: decodeURIComponent(m[1]), path: decodeURIComponent(m[2]) } } catch { return null }
  }
  if (raw.startsWith('//') || /^(data|blob):/i.test(raw)) return null
  const normalized = raw.replace(/^\/?storage\/v1\/object\/(?:public\/)?/, '').replace(/^\/+/, '')
  for (const bucket of BUCKETS) {
    if (normalized.startsWith(`${bucket}/`)) return { bucket, path: normalized.slice(bucket.length + 1) }
  }
  return { bucket: defaultBucket, path: normalized }
}

function isSafeObject(ref: Ref): boolean {
  const { bucket, path } = ref
  if (!BUCKETS.has(bucket) || !path || path.length > 300 || path.startsWith('/') || path.includes('..') || path.includes('\\')) return false
  if (/[\u0000-\u001f]/.test(path)) return false
  const parts = path.split('/')
  if (parts.some((part) => !part || part === '.' || !/^[A-Za-z0-9._~@+-]+$/.test(part))) return false
  if (!/\.[A-Za-z0-9]{2,5}$/.test(parts.at(-1) ?? '')) return false
  if (bucket === PRODUCT_BUCKET) return PRODUCT_PREFIXES.some((prefix) => path.startsWith(prefix))
  if (bucket === VIDEO_BUCKET) return VIDEO_PREFIXES.some((prefix) => path.startsWith(prefix))
  if (bucket === POSTER_BUCKET) return parts.length === 1
  return false
}

function collectValue(value: unknown, bucket: string, out: Ref[]) {
  if (typeof value === 'string') {
    const text = value.trim()
    // JSON columns (e.g. pre-owned images) are parsed, but free-form prose is never scanned.
    if ((text.startsWith('[') && text.endsWith(']')) || (text.startsWith('{') && text.endsWith('}'))) {
      try { collectValue(JSON.parse(text), bucket, out); return } catch { /* treat as a scalar */ }
    }
    const ref = parseRef(value, bucket)
    if (ref && isSafeObject(ref)) out.push(ref)
    return
  }
  if (Array.isArray(value)) { for (const item of value) collectValue(item, bucket, out); return }
  if (value && typeof value === 'object') {
    for (const [key, child] of Object.entries(value as Json)) {
      // Only known image/path/url members are eligible inside JSON media structures.
      if (/^(url|src|path|image|image_url|image_path|original|thumbnail)$/i.test(key)) collectValue(child, bucket, out)
      else if (Array.isArray(child) || (child && typeof child === 'object')) collectValue(child, bucket, out)
    }
  }
}

function refsFromFields(row: Json, fields: string[], bucket: string): Ref[] {
  const refs: Ref[] = []
  for (const field of fields) collectValue(row[field], bucket, refs)
  return refs
}
function dedupe(refs: Ref[]): Ref[] {
  const map = new Map<string, Ref>()
  for (const ref of refs) if (isSafeObject(ref)) map.set(keyOf(ref), ref)
  return [...map.values()]
}

async function fetchAll(admin: SupabaseClient, table: string, columns: string, optional = false): Promise<Json[]> {
  const result: Json[] = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await admin.from(table).select(columns).range(from, from + 999)
    if (error) {
      if (optional && isMissingTable(error)) return []
      throw error
    }
    const page = (data ?? []) as Json[]
    result.push(...page)
    if (page.length < 1000) return result
  }
}

// Scan only the schema-confirmed media columns. Never walk arbitrary text fields.
async function referencedObjects(admin: SupabaseClient): Promise<Set<string>> {
  const [products, colours, preOwned, banners, heroSlots, customerPosters] = await Promise.all([
    fetchAll(admin, 'products', 'main_image_url,images'),
    fetchAll(admin, 'product_colors', 'front_image_url,back_image_url,side_image_url,gallery_urls', true),
    fetchAll(admin, 'pre_owned_products', 'images,video_path'),
    fetchAll(admin, 'homepage_promotional_posters', 'image_url'),
    fetchAll(admin, 'homepage_hero_slots', 'image_url'),
    fetchAll(admin, 'homepage_customer_posters', 'image_path'),
  ])
  const refs: Ref[] = []
  for (const row of products) refs.push(...refsFromFields(row, ['main_image_url', 'images'], PRODUCT_BUCKET))
  for (const row of colours) refs.push(...refsFromFields(row, ['front_image_url', 'back_image_url', 'side_image_url', 'gallery_urls'], PRODUCT_BUCKET))
  for (const row of preOwned) {
    refs.push(...refsFromFields(row, ['images'], PRODUCT_BUCKET))
    refs.push(...refsFromFields(row, ['video_path'], VIDEO_BUCKET))
  }
  for (const row of banners) refs.push(...refsFromFields(row, ['image_url'], PRODUCT_BUCKET))
  for (const row of heroSlots) refs.push(...refsFromFields(row, ['image_url'], PRODUCT_BUCKET))
  for (const row of customerPosters) refs.push(...refsFromFields(row, ['image_path'], POSTER_BUCKET))
  return new Set(dedupe(refs).map(keyOf))
}

function getSessionId(token: string): string | null {
  try {
    const payload = token.split('.')[1]
    if (!payload) return null
    const normalized = payload.replace(/-/g, '+').replace(/_/g, '/')
    const parsed = JSON.parse(atob(normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '='))) as { session_id?: unknown }
    return typeof parsed.session_id === 'string' ? parsed.session_id : null
  } catch { return null }
}

async function requireAdminAndPin(req: Request): Promise<{ userId: string; sessionId: string }> {
  const auth = req.headers.get('Authorization') ?? ''
  const match = auth.match(/^Bearer\s+(\S+)$/i)
  if (!match) throw new HttpError(401, 'Sign in as an administrator first.')
  const token = match[1]
  const caller = createClient(SUPABASE_URL, ANON_KEY, { global: { headers: { Authorization: auth } }, auth: { persistSession: false, autoRefreshToken: false } })
  const { data, error } = await caller.auth.getUser()
  if (error || !data.user) throw new HttpError(401, 'Your session has expired. Sign in again.')
  if (data.user.app_metadata?.role !== 'admin') throw new HttpError(403, 'Only administrators can perform this action.')
  const sessionId = getSessionId(token)
  if (!sessionId) throw new HttpError(401, 'Could not verify this login session. Sign in again.')

  // Reuse the existing manage-admin-pin verification record; never read or alter the PIN itself.
  const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false, autoRefreshToken: false } })
  const { data: verification, error: pinError } = await admin.from('admin_pin_verifications')
    .select('user_id').eq('user_id', data.user.id).eq('auth_session_id', sessionId)
    .gt('verified_until', new Date().toISOString()).maybeSingle()
  if (pinError) throw new HttpError(500, 'Could not verify the administrator PIN session.')
  if (!verification) throw new HttpError(403, 'Verify your 4-digit administrator PIN before deleting content.')
  return { userId: data.user.id, sessionId }
}

async function loadRecord(admin: SupabaseClient, kind: Kind, id: string): Promise<{ found: boolean; name: string; files: Ref[] }> {
  if (kind === 'product') {
    const { data: product, error } = await admin.from('products').select('id,name,main_image_url,images').eq('id', id).maybeSingle()
    if (error) throw error
    if (!product) return { found: false, name: '', files: [] }
    const [variants, colours, hero] = await Promise.all([
      admin.from('product_variants').select('id').eq('product_id', id),
      admin.from('product_colors').select('front_image_url,back_image_url,side_image_url,gallery_urls').eq('product_id', id),
      admin.from('homepage_hero_slots').select('image_url').eq('product_id', id),
    ])
    for (const result of [variants, colours, hero]) if (result.error) throw result.error
    const files = refsFromFields(product as Json, ['main_image_url', 'images'], PRODUCT_BUCKET)
    for (const row of (colours.data ?? []) as Json[]) files.push(...refsFromFields(row, ['front_image_url', 'back_image_url', 'side_image_url', 'gallery_urls'], PRODUCT_BUCKET))
    for (const row of (hero.data ?? []) as Json[]) files.push(...refsFromFields(row, ['image_url'], PRODUCT_BUCKET))
    return { found: true, name: String(product.name ?? ''), files: dedupe(files) }
  }
  if (kind === 'pre_owned') {
    const { data, error } = await admin.from('pre_owned_products').select('id,name,storage,images,video_path').eq('id', id).maybeSingle()
    if (error) throw error
    if (!data) return { found: false, name: '', files: [] }
    const row = data as Json
    return { found: true, name: [row.name, row.storage].filter(Boolean).join(' '), files: dedupe([...refsFromFields(row, ['images'], PRODUCT_BUCKET), ...refsFromFields(row, ['video_path'], VIDEO_BUCKET)]) }
  }
  if (kind === 'customer_poster') {
    const { data, error } = await admin.from('homepage_customer_posters').select('id,customer_name,image_path').eq('id', id).maybeSingle()
    if (error) throw error
    if (!data) return { found: false, name: '', files: [] }
    return { found: true, name: String(data.customer_name ?? 'Customer poster'), files: refsFromFields(data as Json, ['image_path'], POSTER_BUCKET) }
  }
  const { data, error } = await admin.from('homepage_promotional_posters').select('id,title,image_url').eq('id', id).maybeSingle()
  if (error) throw error
  if (!data) return { found: false, name: '', files: [] }
  return { found: true, name: String(data.title ?? 'Homepage banner'), files: refsFromFields(data as Json, ['image_url'], PRODUCT_BUCKET) }
}

async function claimJobs(admin: SupabaseClient, limit = 100): Promise<QueueRow[]> {
  const { data, error } = await admin.rpc('afa_claim_storage_cleanup_jobs', { p_limit: limit, p_worker_id: crypto.randomUUID() })
  if (error) throw error
  return (data ?? []) as QueueRow[]
}
async function releaseJob(admin: SupabaseClient, row: QueueRow, errorMessage?: string) {
  if (errorMessage) {
    const attempts = row.attempts + 1
    const delaySeconds = Math.min(86400, 60 * (2 ** Math.min(attempts, 10)))
    await admin.from('storage_cleanup_queue').update({
      attempts, last_error: errorMessage.slice(0, 500), next_attempt_at: new Date(Date.now() + delaySeconds * 1000).toISOString(),
      locked_until: null, worker_id: null,
    }).eq('id', row.id)
  } else {
    await admin.from('storage_cleanup_queue').delete().eq('id', row.id)
  }
}
async function processQueue(admin: SupabaseClient) {
  const counts = { removed: 0, keptShared: 0, missing: 0, failed: 0, skipped: 0 }
  const jobs = await claimJobs(admin, 100)
  const references = await referencedObjects(admin) // Fail closed: if reference scan fails, do not remove anything.
  for (const job of jobs) {
    const ref = { bucket: job.bucket, path: job.path }
    if (!isSafeObject(ref)) { counts.skipped++; await releaseJob(admin, job); continue }
    if (references.has(keyOf(ref))) { counts.keptShared++; await releaseJob(admin, job); continue }
    const { data, error } = await admin.storage.from(ref.bucket).remove([ref.path])
    if (error) { counts.failed++; await releaseJob(admin, job, error.message); continue }
    if ((data ?? []).some((item: { name: string }) => item.name === ref.path)) counts.removed++
    else counts.missing++ // Already absent is an idempotent success.
    await releaseJob(admin, job)
  }
  const { count, error } = await admin.from('storage_cleanup_queue').select('id', { count: 'exact', head: true })
  if (error) throw error
  return { counts, pending: count ?? 0, processed: jobs.length }
}

async function deleteRecord(admin: SupabaseClient, kind: Kind, id: string) {
  const record = await loadRecord(admin, kind, id)
  if (!record.found) throw new HttpError(404, 'This item no longer exists.')
  const files = dedupe(record.files)
  const { error } = await admin.rpc('afa_admin_delete_content', { p_kind: kind, p_id: id, p_files: files })
  if (error) {
    if (error.code === '23503') throw new HttpError(409, error.message)
    if (error.code === 'P0002') throw new HttpError(404, 'This item no longer exists.')
    if (error.code === '42883' || /afa_admin_delete_content/.test(error.message)) throw new HttpError(500, 'The deletion migration is not installed. No record was deleted.')
    throw new HttpError(500, `Database deletion failed. No record was deleted. ${error.message}`)
  }
  let cleanup: { counts: Json; pending: number; processed: number }
  try { cleanup = await processQueue(admin) }
  catch (e) {
    console.error('Record was deleted, but storage cleanup is queued:', (e as Error).message)
    cleanup = { counts: { failed: files.length }, pending: files.length, processed: 0 }
  }
  return { ok: true, status: cleanup.pending > 0 ? 'cleanup_pending' : 'deleted', kind, id, name: record.name, files: cleanup.counts, pending: cleanup.pending }
}

async function releaseMedia(admin: SupabaseClient, body: Json) {
  const raw = Array.isArray(body.refs) ? body.refs.slice(0, 100) : []
  const refs: Ref[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const value = (item as Json).value
    const bucket = typeof (item as Json).bucket === 'string' ? String((item as Json).bucket) : PRODUCT_BUCKET
    if (!BUCKETS.has(bucket)) continue
    const ref = parseRef(value, bucket)
    if (ref && isSafeObject(ref)) refs.push(ref)
  }
  const unique = dedupe(refs)
  if (unique.length) {
    const { error } = await admin.from('storage_cleanup_queue').upsert(
      unique.map((ref) => ({ bucket: ref.bucket, path: ref.path, source: 'release' })),
      { onConflict: 'bucket,path', ignoreDuplicates: true },
    )
    if (error) throw new HttpError(500, `Could not queue old media: ${error.message}`)
  }
  const result = await processQueue(admin)
  return { ok: true, status: result.pending > 0 ? 'cleanup_pending' : 'queued_or_removed', files: result.counts, pending: result.pending }
}

const ACTION_KIND: Record<string, Kind> = {
  delete_product: 'product', delete_pre_owned: 'pre_owned',
  delete_customer_poster: 'customer_poster', delete_banner: 'banner',
}
const ID = /^[A-Za-z0-9_-]{1,64}$/

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders(req.headers.get('Origin')) })
  if (req.method !== 'POST') return reply(req, 405, { ok: false, error: 'Method not allowed.' })
  try {
    if (!SUPABASE_URL || !ANON_KEY || !SERVICE_KEY) throw new HttpError(500, 'Deletion service is not configured.')
    let body: Json
    try { body = await req.json() as Json } catch { throw new HttpError(400, 'Invalid JSON request.') }
    const action = String(body.action ?? '')

    // Scheduled worker authentication is isolated to retry_cleanup; the secret cannot delete records or release arbitrary media.
    if (action === 'retry_cleanup') {
      const isWorker = !!WORKER_SECRET && req.headers.get('x-cleanup-worker-secret') === WORKER_SECRET
      if (!isWorker) await requireAdminAndPin(req) // keep the existing admin UI's manual retry action PIN-protected
      const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false, autoRefreshToken: false } })
      const result = await processQueue(admin)
      return reply(req, 200, { ok: true, files: result.counts, pending: result.pending, processed: result.processed })
    }

    await requireAdminAndPin(req)
    const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false, autoRefreshToken: false } })
    if (ACTION_KIND[action]) {
      const id = String(body.id ?? '')
      if (!ID.test(id)) throw new HttpError(400, 'Invalid item id.')
      return reply(req, 200, await deleteRecord(admin, ACTION_KIND[action], id))
    }
    if (action === 'release_media') return reply(req, 200, await releaseMedia(admin, body))
    throw new HttpError(400, 'Unknown action.')
  } catch (e) {
    if (e instanceof HttpError) return reply(req, e.status, { ok: false, error: e.message })
    const error = e as { message?: string }
    console.error('admin-delete-content failed:', error?.message ?? e)
    return reply(req, 500, { ok: false, error: 'The operation could not be completed. Please try again.' })
  }
})
