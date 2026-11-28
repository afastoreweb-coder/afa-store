import { BUSINESS } from '../data/contactDetails'
import { isSupabaseConfigured, requireSupabase } from './supabase'

/**
 * Contact form submission.
 *
 * Supabase is the intended destination. It is disconnected in this frontend-only build, so until it is reconnected the
 * message is handed to the visitor's email app instead (a pre-filled mailto: to the shop). Nothing is faked: the form
 * only reports "sent" when a message actually went somewhere.
 *
 * The table, its row-level security (anonymous INSERT only, admin read / status update) and the notification triggers are
 * created by supabase/migrations/202611180002_notifications.sql and 202611200003_notification_integrations.sql.
 * The original minimal shape was:
 *
 *   create table public.contact_messages (
 *     id uuid primary key default gen_random_uuid(),
 *     full_name text not null,
 *     email text not null,
 *     subject text not null,
 *     message text not null,
 *     created_at timestamptz not null default now()
 *   );
 *
 * Only the public anon key is ever used in the browser. Never put a service-role key in this project.
 */

export interface ContactPayload {
  fullName: string
  email: string
  subject: string
  message: string
  /** 'website_enquiry' for the "Enquire Now" links (product enquiries), 'contact_form' for the plain contact page. */
  source?: 'contact_form' | 'website_enquiry'
}

export type ContactResult = { via: 'supabase' } | { via: 'email-app' }

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
export const MESSAGE_MIN = 10
export const MESSAGE_MAX = 2000

export function buildMailtoUrl(p: ContactPayload): string {
  const body = `${p.message}\n\n—\n${p.fullName}\n${p.email}`
  return `mailto:${BUSINESS.email}?subject=${encodeURIComponent(`${p.subject} – ${p.fullName}`)}&body=${encodeURIComponent(body)}`
}

export async function submitContactMessage(p: ContactPayload): Promise<ContactResult> {
  if (isSupabaseConfigured) {
    const supabase = requireSupabase()
    const base = { full_name: p.fullName, email: p.email, subject: p.subject, message: p.message }
    let { error } = await supabase.from('contact_messages').insert({ ...base, source: p.source ?? 'contact_form' })
    // Until migration 202611200003 adds the `source` column, keep the contact form working without it.
    if (error && (error.code === 'PGRST204' || error.code === '42703') && /source/i.test(error.message)) {
      ;({ error } = await supabase.from('contact_messages').insert(base))
    }
    if (error) throw new Error(error.message)
    return { via: 'supabase' }
  }
  // Frontend-only fallback: open the visitor's email app with the message ready to send.
  window.location.href = buildMailtoUrl(p)
  return { via: 'email-app' }
}
