# AFA Store — Notifications Settings update

## Files in this patch
- `src/admin/pages/NotificationsSettings.tsx` — Notifications settings UI, live history, filters, read/delete actions and saved preferences.
- `src/admin/pages/notifications.css` — page styling matching the supplied dark/gold reference.
- `src/admin/lib/notificationCount.ts` — unread count used by the admin header bell.
- `src/admin/components/Header.tsx` — bell count now uses notification history and opens Notifications.
- `src/admin/components/Sidebar.tsx` — adds Notifications under Store Settings.
- `src/App.tsx` — registers `/admin/settings/notifications`.
- `supabase/migrations/202611180002_notifications.sql` — notification tables, RLS, stock/sale/contact triggers.

## Apply
Run `supabase/migrations/202611180002_notifications.sql` in the Supabase SQL editor after the existing AFA Store migrations, especially the stock-management and store-settings migrations.

## Implemented from the current schema
- Inventory low/out-of-stock alerts are generated from the existing `stock_alerts` table. A notification is generated when an alert becomes active/reopens, not for every quantity update while the same alert remains active.
- Stock added/adjusted alerts use the existing append-only `stock_adjustments` history.
- Physical shop sale notifications use the existing `shop_sales` table. No online-order/checkout events are added.
- Website contact form submissions are stored in `contact_messages` and generate a customer notification. The migration grants public INSERT only; reads are admin-only.
- Preferences, channel settings, notification history, read state and deletes persist in Supabase. The admin bell count is sourced from unread notification rows and updates through Realtime when enabled.

## Integrations / schema gaps that still need configuration
- Email preferences and recipient address are persisted, but actual email sending is intentionally not simulated. Configure a server-side Supabase Edge Function or trusted server with an email provider (for example Resend), store provider credentials as server secrets, and wire notification events to that function before enabling email delivery.
- WhatsApp remains disabled in the UI until a supported WhatsApp Business API provider and credentials are configured.
- The current project has no enquiry CRM/status table or enquiry-update/resolution workflow. The migration wires the existing public contact form submission event; enquiry updated/resolved events need the corresponding real enquiry table and status transitions.
- The existing `shop_sales` schema has no cancelled/corrected status or cancellation workflow. Those events require that workflow before they can be emitted.
- Daily/monthly summary preferences are stored, but scheduled summary generation needs a configured scheduler (for example pg_cron or an external scheduled Edge Function). No schedule is silently assumed.
- Clicking inventory and sales history items opens the corresponding existing admin pages. There is no dedicated contact-message management page in the current source.

## Security
- Browser code uses the existing Supabase anon key only.
- Notification tables use RLS and the existing trusted `app_metadata.role = 'admin'` claim convention.
- No service-role key or email/WhatsApp provider secret is added to frontend code.
