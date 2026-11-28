// Supabase Edge Function: send-notification-emails
// Delivers queued e-mail notifications (public.notification_deliveries, status = 'pending') through Resend.
// Server-side only. Required function secrets (Dashboard > Edge Functions > Secrets, or `supabase secrets set`):
//   RESEND_API_KEY             API key from your Resend account (never put it in the frontend or in git)
//   NOTIFICATION_FROM_EMAIL    a sender on a domain verified in Resend, e.g. "AFA Store <alerts@yourdomain.com>"
//   NOTIFICATION_WORKER_SECRET a long random string; callers must send it in the x-worker-secret header
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided to Edge Functions automatically.
// Schedule: Dashboard > Integrations > Cron > create a job that invokes this function every minute with the
// x-worker-secret header. Deploy with: supabase functions deploy send-notification-emails --no-verify-jwt
// WhatsApp is intentionally NOT handled: it stays unavailable until a real WhatsApp Business API provider exists.
import { createClient } from 'npm:@supabase/supabase-js@2'

const MAX_ATTEMPTS = 5
const BATCH = 20

const escapeHtml = (v: string) =>
  v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 })

  const secret = Deno.env.get('NOTIFICATION_WORKER_SECRET') ?? ''
  const provided = req.headers.get('x-worker-secret') ?? ''
  if (!secret || !timingSafeEqual(secret, provided)) return new Response('Unauthorized', { status: 401 })

  const apiKey = Deno.env.get('RESEND_API_KEY')
  const from = Deno.env.get('NOTIFICATION_FROM_EMAIL')
  if (!apiKey || !from) {
    // Not configured: report it and leave every delivery pending (nothing is marked as sent).
    return Response.json({ ok: false, error: 'Email provider is not configured (RESEND_API_KEY / NOTIFICATION_FROM_EMAIL).' }, { status: 503 })
  }

  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false },
  })

  const { data: pending, error } = await supabase
    .from('notification_deliveries')
    .select('id, notification_id, recipient, attempts')
    .eq('status', 'pending').eq('channel', 'email').lt('attempts', MAX_ATTEMPTS)
    .order('created_at', { ascending: true }).limit(BATCH)
  if (error) return Response.json({ ok: false, error: error.message }, { status: 500 })

  let sent = 0, skipped = 0, failed = 0
  for (const delivery of pending ?? []) {
    const mark = (patch: Record<string, unknown>) =>
      supabase.from('notification_deliveries').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', delivery.id)

    const { data: note } = await supabase.from('notifications')
      .select('title, description, event_type, admin_user_id').eq('id', delivery.notification_id).maybeSingle()
    if (!note) { await mark({ status: 'skipped', last_error: 'Notification no longer exists.' }); skipped++; continue }

    // Re-check the owner's settings at send time: the event preference and the e-mail channel may have changed since queueing.
    let recipient = delivery.recipient as string
    if (note.admin_user_id) {
      const [{ data: pref }, { data: channel }] = await Promise.all([
        supabase.from('notification_preferences').select('is_enabled')
          .eq('admin_user_id', note.admin_user_id).eq('event_type', note.event_type).maybeSingle(),
        supabase.from('notification_channels').select('email_enabled, email_address')
          .eq('admin_user_id', note.admin_user_id).maybeSingle(),
      ])
      if (pref && pref.is_enabled === false) { await mark({ status: 'skipped', last_error: 'Event preference switched off.' }); skipped++; continue }
      if (!channel?.email_enabled || !channel.email_address) { await mark({ status: 'skipped', last_error: 'Email channel switched off.' }); skipped++; continue }
      recipient = channel.email_address
    }

    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from, to: [recipient], subject: `AFA Store: ${note.title}`,
          text: `${note.title}\n\n${note.description}\n`,
          html: `<h2>${escapeHtml(note.title)}</h2><p>${escapeHtml(note.description)}</p>`,
        }),
      })
      if (!res.ok) throw new Error(`Resend responded ${res.status}: ${(await res.text()).slice(0, 300)}`)
      await mark({ status: 'sent', sent_at: new Date().toISOString(), attempts: delivery.attempts + 1, last_error: null })
      sent++
    } catch (e) {
      const attempts = delivery.attempts + 1
      await mark({ status: attempts >= MAX_ATTEMPTS ? 'failed' : 'pending', attempts, last_error: e instanceof Error ? e.message.slice(0, 500) : 'Send failed.' })
      failed++
    }
  }
  return Response.json({ ok: true, sent, skipped, failed })
})
