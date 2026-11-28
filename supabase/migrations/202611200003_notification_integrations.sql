-- AFA STORE: complete the notification event integrations.
-- Builds on 202611180002_notifications.sql (tables, preferences, channels, stock/sale/contact triggers) and
-- 202611160001_stock_management.sql. Additive and re-runnable. No online-order objects are created.
--
-- Adds:
--   * customer events  : new website enquiry vs contact-form submission, enquiry updated, enquiry resolved
--   * inventory events : stock changed by a direct edit (not through adjust_stock) is now reported too
--   * sales events     : sale cancelled / corrected (owner-only RPCs), daily and monthly summaries
--   * delivery         : create_store_notification honours the dashboard / email channel settings and queues e-mails
--                        in notification_deliveries for the send-notification-emails Edge Function (server side)
--   * WhatsApp         : stays unavailable (database refuses to enable it)

-- 0. Fail early, with a clear message, when a prerequisite migration has not been applied to THIS database.
do $$ begin
  if to_regclass('public.notifications') is null
     or to_regclass('public.notification_preferences') is null
     or to_regclass('public.notification_channels') is null then
    raise exception 'Apply 202611180002_notifications.sql first: the notification tables do not exist in this database.';
  end if;
  if to_regclass('public.shop_sales') is null or to_regclass('public.stock_adjustments') is null
     or to_regclass('public.stock_alerts') is null then
    raise exception 'Apply 202611160001_stock_management.sql first: the stock / shop sales tables do not exist.';
  end if;
end $$;

-- 1. WhatsApp cannot be enabled until a real WhatsApp Business API integration exists.
update public.notification_channels set whatsapp_enabled = false where whatsapp_enabled;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'notification_channels_whatsapp_unavailable') then
    alter table public.notification_channels
      add constraint notification_channels_whatsapp_unavailable check (whatsapp_enabled = false);
  end if;
end $$;

-- 2. Enquiries: the real source is public.contact_messages (contact page + the "Enquire Now" links).
alter table public.contact_messages
  add column if not exists source text not null default 'contact_form',
  add column if not exists status text not null default 'new',
  add column if not exists updated_at timestamptz not null default now(),
  add column if not exists resolved_at timestamptz;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'contact_messages_source_check') then
    alter table public.contact_messages add constraint contact_messages_source_check
      check (source in ('contact_form','website_enquiry'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'contact_messages_status_check') then
    alter table public.contact_messages add constraint contact_messages_status_check
      check (status in ('new','in_progress','resolved'));
  end if;
end $$;
create index if not exists contact_messages_status_idx on public.contact_messages(status, created_at desc);

-- Visitors may only INSERT new messages, and only the content columns. Admins may change the status only.
drop policy if exists contact_messages_public_insert on public.contact_messages;
create policy contact_messages_public_insert on public.contact_messages for insert to anon, authenticated
  with check (status = 'new' and resolved_at is null);
revoke insert on public.contact_messages from anon, authenticated;
grant insert (full_name, email, subject, message, source) on public.contact_messages to anon, authenticated;

drop policy if exists contact_messages_admin_update on public.contact_messages;
create policy contact_messages_admin_update on public.contact_messages for update to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
revoke update on public.contact_messages from anon, authenticated;
grant update (status) on public.contact_messages to authenticated;

create or replace function public.contact_messages_touch() returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  if new.status = 'resolved' and old.status is distinct from 'resolved' then new.resolved_at := now();
  elsif new.status <> 'resolved' then new.resolved_at := null; end if;
  return new;
end $$;
drop trigger if exists contact_messages_touch on public.contact_messages;
create trigger contact_messages_touch before update on public.contact_messages
  for each row execute function public.contact_messages_touch();

-- 3. Delivery queue for e-mail (processed server-side by the send-notification-emails Edge Function).
create table if not exists public.notification_deliveries (
  id uuid primary key default gen_random_uuid(),
  notification_id uuid not null references public.notifications(id) on delete cascade,
  channel text not null check (channel in ('email')),   -- no 'whatsapp' until a real provider is configured
  recipient text not null,
  status text not null default 'pending' check (status in ('pending','sent','failed','skipped')),
  attempts integer not null default 0,
  last_error text,
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (notification_id, channel)                      -- one e-mail per notification, ever
);
create index if not exists notification_deliveries_pending_idx on public.notification_deliveries(created_at) where status = 'pending';
alter table public.notification_deliveries enable row level security;
-- No policies and no grants: only the service role (the Edge Function) and SECURITY DEFINER functions touch this table.
revoke all on public.notification_deliveries from anon, authenticated;

-- 4. One entry point for every notification. Respects, in order: the event preference, the dashboard channel and the
--    e-mail channel. Duplicates are impossible (unique dedupe_key + unique delivery per notification).
create or replace function public.create_store_notification(
  p_category text, p_event_type text, p_title text, p_description text,
  p_related_id uuid, p_dedupe_key text
) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_admin uuid := auth.uid();
  v_dash boolean := true; v_email boolean := false; v_addr text;
  v_id uuid;
begin
  if v_admin is null then
    select admin_user_id into v_admin from public.notification_channels order by created_at limit 1;
  end if;
  if v_admin is not null then
    if exists (
      select 1 from public.notification_preferences
      where admin_user_id = v_admin and event_type = p_event_type and is_enabled = false
    ) then return; end if;
    select dashboard_enabled, (email_enabled and coalesce(btrim(email_address), '') <> ''), nullif(btrim(email_address), '')
      into v_dash, v_email, v_addr
      from public.notification_channels where admin_user_id = v_admin;
    if not found then v_dash := true; v_email := false; v_addr := null; end if;
  end if;
  -- Every channel switched off: nothing to deliver.
  if not v_dash and not v_email then return; end if;

  -- With the dashboard channel off the row is kept only as the e-mail source and never counts as unread.
  insert into public.notifications(admin_user_id, category, event_type, title, description, related_record_id, dedupe_key, is_read)
  values (v_admin, p_category, p_event_type, p_title, p_description, p_related_id, p_dedupe_key, not v_dash)
  on conflict (dedupe_key) do nothing
  returning id into v_id;

  if v_id is not null and v_email then
    insert into public.notification_deliveries(notification_id, channel, recipient)
    values (v_id, 'email', v_addr) on conflict (notification_id, channel) do nothing;
  end if;
end $$;
revoke all on function public.create_store_notification(text,text,text,text,uuid,text) from public, anon, authenticated;

-- 5. Customer events.
create or replace function public.notify_new_contact_message()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.create_store_notification(
    'customer',
    case when new.source = 'website_enquiry' then 'new_website_enquiry' else 'new_contact_submission' end,
    case when new.source = 'website_enquiry' then 'New Website Enquiry' else 'New Contact Form Submission' end,
    format('%s — %s', new.full_name, new.subject), new.id, 'contact-message:' || new.id::text);
  return new;
end $$;
drop trigger if exists notifications_from_contact_messages on public.contact_messages;
create trigger notifications_from_contact_messages after insert on public.contact_messages
  for each row execute function public.notify_new_contact_message();

create or replace function public.notify_contact_message_status()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status is not distinct from old.status then return new; end if;
  perform public.create_store_notification(
    'customer',
    case when new.status = 'resolved' then 'enquiry_resolved' else 'enquiry_updated' end,
    case when new.status = 'resolved' then 'Enquiry Resolved' else 'Customer Enquiry Updated' end,
    format('%s — %s (now %s)', new.full_name, new.subject, replace(new.status, '_', ' ')),
    new.id,
    'enquiry-status:' || new.id::text || ':' || new.status || ':' || extract(epoch from new.updated_at)::text);
  return new;
end $$;
drop trigger if exists notifications_from_contact_status on public.contact_messages;
create trigger notifications_from_contact_status after update of status on public.contact_messages
  for each row execute function public.notify_contact_message_status();

-- 6. Inventory events.
-- 6a. The stock-adjustment notification now also skips the restock written by a sale cancellation (the sale gets its own event).
create or replace function public.notify_stock_adjustment_event()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_event text; v_title text; v_desc text;
begin
  if new.reason = 'shop_sale' then return new; end if;
  if new.reason = 'returned' and coalesce(new.reference_number, '') like 'SALE-%' then return new; end if;
  if new.reason = 'new_stock_received' and new.adjustment_type = 'increase' then
    v_event := 'new_stock_added'; v_title := 'New Stock Added';
  else
    v_event := 'stock_adjusted'; v_title := 'Stock Quantity Updated';
  end if;
  v_desc := format('%s%s — quantity changed from %s to %s.',
    new.item_name, case when coalesce(new.item_label,'') = '' then '' else ' · ' || new.item_label end,
    new.previous_quantity, new.new_quantity);
  perform public.create_store_notification('inventory', v_event, v_title, v_desc,
    coalesce(new.variant_id, new.pre_owned_id), 'stock-adjustment:' || new.id::text);
  return new;
end $$;

-- 6b. Quantity edited directly on the product (Products page "Update stock" / pre-owned edit) never goes through
--     adjust_stock(), so no history row exists. A DEFERRED trigger runs at commit: when the same transaction did write
--     a matching stock_adjustments row, adjust_stock() already notified and this stays silent (no duplicates).
create or replace function public.notify_direct_stock_change()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_type text := tg_argv[0];
  v_old integer := coalesce(old.stock_quantity, 0);
  v_new integer := coalesce(new.stock_quantity, 0);
  v_name text; v_label text; v_logged boolean;
begin
  if v_old = v_new then return null; end if;
  select exists (
    select 1 from public.stock_adjustments a
    where a.created_at = now() and a.previous_quantity = v_old and a.new_quantity = v_new
      and ((v_type = 'new' and a.variant_id = new.id) or (v_type = 'pre_owned' and a.pre_owned_id = new.id))
  ) into v_logged;
  if v_logged then return null; end if;

  if v_type = 'new' then
    select p.name into v_name from public.products p where p.id = new.product_id;
    v_label := concat_ws(' · ', nullif(new.variant_label, ''), nullif(new.colour_name, ''));
  else
    v_name := new.name;
    v_label := concat_ws(' · ', nullif(new.storage, ''), nullif(new.color, ''));
  end if;
  perform public.create_store_notification('inventory', 'stock_adjusted', 'Stock Quantity Updated',
    format('%s%s — quantity changed from %s to %s.', coalesce(v_name, 'Product'),
           case when coalesce(v_label, '') = '' then '' else ' · ' || v_label end, v_old, v_new),
    new.id, 'stock-direct:' || new.id::text || ':' || txid_current()::text || ':' || v_old::text || ':' || v_new::text);
  return null;
end $$;

drop trigger if exists notify_variant_direct_stock on public.product_variants;
create constraint trigger notify_variant_direct_stock after update of stock_quantity on public.product_variants
  deferrable initially deferred for each row
  when (old.stock_quantity is distinct from new.stock_quantity)
  execute function public.notify_direct_stock_change('new');

drop trigger if exists notify_preowned_direct_stock on public.pre_owned_products;
create constraint trigger notify_preowned_direct_stock after update of stock_quantity on public.pre_owned_products
  deferrable initially deferred for each row
  when (old.stock_quantity is distinct from new.stock_quantity)
  execute function public.notify_direct_stock_change('pre_owned');

-- 7. Sales: cancellation and correction of PHYSICAL shop sales (there is no online ordering).
alter table public.shop_sales
  add column if not exists status text not null default 'completed',
  add column if not exists cancelled_at timestamptz,
  add column if not exists cancelled_reason text,
  add column if not exists corrected_at timestamptz,
  add column if not exists updated_at timestamptz not null default now();
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'shop_sales_status_check') then
    alter table public.shop_sales add constraint shop_sales_status_check check (status in ('completed','cancelled'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'shop_sales_cancel_reason_len') then
    alter table public.shop_sales add constraint shop_sales_cancel_reason_len
      check (cancelled_reason is null or char_length(cancelled_reason) <= 200);
  end if;
end $$;

-- Cancelled sales no longer count towards revenue, units or averages.
create or replace function public.shop_sales_summary(p_from timestamptz, p_to timestamptz)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v jsonb;
begin
  if not public.stock_is_owner() then raise exception 'Only the store owner can view shop sales.' using errcode = '42501'; end if;
  select jsonb_build_object(
    'total_revenue', coalesce(sum(total_amount_lkr),0),
    'units_sold', coalesce(sum(quantity),0),
    'average_sale', coalesce(avg(total_amount_lkr),0),
    'sales_count', count(*)
  ) into v from public.shop_sales where sold_at >= p_from and sold_at < p_to and status <> 'cancelled';
  return v;
end $$;
revoke all on function public.shop_sales_summary(timestamptz,timestamptz) from public, anon;
grant execute on function public.shop_sales_summary(timestamptz,timestamptz) to authenticated;

-- Cancel: returns the units to stock through the existing atomic adjust_stock() (so history stays complete).
create or replace function public.cancel_shop_sale(p_sale_id uuid, p_reason text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_sale public.shop_sales%rowtype; v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  if not public.stock_is_owner() then raise exception 'Only the store owner can cancel shop sales.' using errcode = '42501'; end if;
  if v_reason is not null and char_length(v_reason) > 200 then raise exception 'The reason is limited to 200 characters.'; end if;
  select * into v_sale from public.shop_sales where id = p_sale_id for update;
  if not found then raise exception 'That sale no longer exists.'; end if;
  if v_sale.status = 'cancelled' then raise exception 'This sale is already cancelled.'; end if;
  begin
    perform public.adjust_stock(v_sale.item_type, v_sale.item_id, 'increase', v_sale.quantity, 'returned',
      v_sale.invoice_no, left('Sale cancelled' || coalesce(': ' || v_reason, ''), 200));
  exception when others then
    -- The product itself was deleted since the sale: there is no stock row to restore, the sale can still be cancelled.
    if sqlerrm not like 'That product no longer exists%' then raise; end if;
  end;
  update public.shop_sales set status = 'cancelled', cancelled_at = now(), cancelled_reason = v_reason, updated_at = now()
   where id = p_sale_id returning * into v_sale;
  return to_jsonb(v_sale);
end $$;
revoke all on function public.cancel_shop_sale(uuid, text) from public, anon;
grant execute on function public.cancel_shop_sale(uuid, text) to authenticated;

-- Correct: price, purchase cost, customer and notes of a completed sale. The quantity cannot change here because it moves
-- stock: cancel the sale and record it again instead.
create or replace function public.correct_shop_sale(
  p_sale_id uuid, p_unit_price_lkr numeric, p_unit_purchase_cost_lkr numeric, p_customer text default null, p_notes text default null
) returns jsonb language plpgsql security definer set search_path = public as $$
declare v_sale public.shop_sales%rowtype;
begin
  if not public.stock_is_owner() then raise exception 'Only the store owner can correct shop sales.' using errcode = '42501'; end if;
  if p_unit_price_lkr is null or p_unit_price_lkr <= 0 then raise exception 'Enter a valid selling price.'; end if;
  if p_unit_purchase_cost_lkr is null or p_unit_purchase_cost_lkr < 0 then raise exception 'Enter a valid unit purchase cost.'; end if;
  if char_length(coalesce(p_customer, '')) > 120 then raise exception 'Customer details are limited to 120 characters.'; end if;
  if char_length(coalesce(p_notes, '')) > 200 then raise exception 'Sale notes are limited to 200 characters.'; end if;
  select * into v_sale from public.shop_sales where id = p_sale_id for update;
  if not found then raise exception 'That sale no longer exists.'; end if;
  if v_sale.status <> 'completed' then raise exception 'Only a completed sale can be corrected.'; end if;
  update public.shop_sales set
    unit_price_lkr = p_unit_price_lkr, unit_purchase_cost_lkr = p_unit_purchase_cost_lkr,
    total_amount_lkr = round(v_sale.quantity * p_unit_price_lkr, 2),
    customer = nullif(btrim(coalesce(p_customer, '')), ''), notes = nullif(btrim(coalesce(p_notes, '')), ''),
    corrected_at = now(), updated_at = now()
   where id = p_sale_id returning * into v_sale;
  return to_jsonb(v_sale);
end $$;
revoke all on function public.correct_shop_sale(uuid, numeric, numeric, text, text) from public, anon;
grant execute on function public.correct_shop_sale(uuid, numeric, numeric, text, text) to authenticated;

create or replace function public.notify_shop_sale_change()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_what text;
begin
  v_what := format('%s%s — %s unit(s), LKR %s. Invoice %s',
    new.product_name, case when coalesce(new.product_label,'') = '' then '' else ' · ' || new.product_label end,
    new.quantity, to_char(new.total_amount_lkr, 'FM999,999,990.00'), new.invoice_no);
  if old.status <> 'cancelled' and new.status = 'cancelled' then
    perform public.create_store_notification('sales', 'sale_cancelled_corrected', 'Shop Sale Cancelled',
      v_what || ' was cancelled and stock was returned.', new.id, 'shop-sale-cancelled:' || new.id::text);
  elsif new.status = 'completed'
        and (old.unit_price_lkr, old.unit_purchase_cost_lkr, old.total_amount_lkr, old.customer, old.notes)
            is distinct from (new.unit_price_lkr, new.unit_purchase_cost_lkr, new.total_amount_lkr, new.customer, new.notes) then
    perform public.create_store_notification('sales', 'sale_cancelled_corrected', 'Shop Sale Corrected',
      v_what || ' was corrected.', new.id, 'shop-sale-corrected:' || new.id::text || ':' || extract(epoch from new.updated_at)::text);
  end if;
  return new;
end $$;
drop trigger if exists notifications_from_shop_sale_changes on public.shop_sales;
create trigger notifications_from_shop_sale_changes after update on public.shop_sales
  for each row execute function public.notify_shop_sale_change();

-- 8. Daily and monthly summaries, computed from the real shop_sales rows (cancelled sales excluded).
--    A day or month with no sales produces no notification. Business time zone: Asia/Colombo.
create or replace function public.generate_daily_sales_summary(p_day date default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_day date := coalesce(p_day, (now() at time zone 'Asia/Colombo')::date);
  v_count integer; v_units numeric; v_total numeric;
begin
  select count(*), coalesce(sum(quantity), 0), coalesce(sum(total_amount_lkr), 0) into v_count, v_units, v_total
    from public.shop_sales
   where status <> 'cancelled'
     and sold_at >= (v_day::timestamp at time zone 'Asia/Colombo')
     and sold_at <  ((v_day + 1)::timestamp at time zone 'Asia/Colombo');
  if v_count = 0 then return; end if;
  perform public.create_store_notification('sales', 'daily_sales_summary',
    'Daily Sales Summary — ' || to_char(v_day, 'DD Mon YYYY'),
    format('%s sale(s), %s unit(s), total LKR %s.', v_count, v_units, to_char(v_total, 'FM999,999,990.00')),
    null, 'daily-summary:' || v_day::text);
end $$;
revoke all on function public.generate_daily_sales_summary(date) from public, anon, authenticated;

create or replace function public.generate_monthly_sales_summary(p_month date default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_today date := (now() at time zone 'Asia/Colombo')::date;
  v_start date; v_count integer; v_units numeric; v_total numeric;
begin
  if p_month is null then
    if extract(day from v_today) <> 1 then return; end if;          -- scheduled run: only on the 1st, for the month just ended
    v_start := (date_trunc('month', v_today) - interval '1 month')::date;
  else
    v_start := date_trunc('month', p_month)::date;
  end if;
  select count(*), coalesce(sum(quantity), 0), coalesce(sum(total_amount_lkr), 0) into v_count, v_units, v_total
    from public.shop_sales
   where status <> 'cancelled'
     and sold_at >= (v_start::timestamp at time zone 'Asia/Colombo')
     and sold_at <  ((v_start + interval '1 month')::timestamp at time zone 'Asia/Colombo');
  if v_count = 0 then return; end if;
  perform public.create_store_notification('sales', 'monthly_sales_summary',
    'Monthly Sales Summary — ' || to_char(v_start, 'Mon YYYY'),
    format('%s sale(s), %s unit(s), total LKR %s.', v_count, v_units, to_char(v_total, 'FM999,999,990.00')),
    null, 'monthly-summary:' || to_char(v_start, 'YYYY-MM'));
end $$;
revoke all on function public.generate_monthly_sales_summary(date) from public, anon, authenticated;

-- Schedule (needs the pg_cron extension: Dashboard > Database > Extensions). Times are UTC; Colombo is UTC+05:30.
--   daily   : 18:29 UTC = 23:59 Colombo         monthly : 18:40 UTC = 00:10 Colombo (runs only when that day is the 1st)
do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname in ('afa-daily-sales-summary', 'afa-monthly-sales-summary');
    perform cron.schedule('afa-daily-sales-summary', '29 18 * * *', 'select public.generate_daily_sales_summary()');
    perform cron.schedule('afa-monthly-sales-summary', '40 18 * * *', 'select public.generate_monthly_sales_summary()');
  else
    raise notice 'pg_cron is not enabled: enable it and re-run this migration (or call the two generate_*_sales_summary functions from another scheduler) so daily and monthly summaries are produced.';
  end if;
end $$;

notify pgrst, 'reload schema';
