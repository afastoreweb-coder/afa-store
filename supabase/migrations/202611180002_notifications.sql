-- AFA STORE — Notification preferences and event history.
-- Additive migration: existing enquiries, inventory and sales tables are reused.
-- Admin authorization follows the existing trusted JWT app_metadata.role = 'admin' convention.

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  admin_user_id uuid,
  category text not null check (category in ('customer','inventory','sales')),
  event_type text not null,
  title text not null,
  description text not null,
  related_record_id uuid,
  dedupe_key text not null unique,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists notifications_owner_created_idx on public.notifications(admin_user_id, created_at desc);
create index if not exists notifications_owner_unread_idx on public.notifications(admin_user_id, is_read, created_at desc);
create index if not exists notifications_category_created_idx on public.notifications(category, created_at desc);

create table if not exists public.notification_preferences (
  id uuid primary key default gen_random_uuid(),
  admin_user_id uuid not null,
  event_type text not null,
  is_enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(admin_user_id, event_type)
);
create index if not exists notification_preferences_owner_idx on public.notification_preferences(admin_user_id);

create table if not exists public.notification_channels (
  id uuid primary key default gen_random_uuid(),
  admin_user_id uuid not null unique,
  dashboard_enabled boolean not null default true,
  email_enabled boolean not null default false,
  email_address text,
  whatsapp_enabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint notification_channels_email_check check (
    email_address is null or email_address ~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]{2,}$'
  )
);

create or replace function public.notifications_touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
drop trigger if exists notification_preferences_touch on public.notification_preferences;
create trigger notification_preferences_touch before update on public.notification_preferences
for each row execute function public.notifications_touch_updated_at();
drop trigger if exists notification_channels_touch on public.notification_channels;
create trigger notification_channels_touch before update on public.notification_channels
for each row execute function public.notifications_touch_updated_at();

alter table public.notifications enable row level security;
alter table public.notification_preferences enable row level security;
alter table public.notification_channels enable row level security;

drop policy if exists notifications_admin_read on public.notifications;
create policy notifications_admin_read on public.notifications for select to authenticated
using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  and (admin_user_id is null or admin_user_id = auth.uid()));
drop policy if exists notifications_admin_update on public.notifications;
create policy notifications_admin_update on public.notifications for update to authenticated
using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  and (admin_user_id is null or admin_user_id = auth.uid()))
with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  and (admin_user_id is null or admin_user_id = auth.uid()));
drop policy if exists notifications_admin_delete on public.notifications;
create policy notifications_admin_delete on public.notifications for delete to authenticated
using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  and (admin_user_id is null or admin_user_id = auth.uid()));

drop policy if exists notification_preferences_admin_all on public.notification_preferences;
create policy notification_preferences_admin_all on public.notification_preferences for all to authenticated
using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin' and admin_user_id = auth.uid())
with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin' and admin_user_id = auth.uid());

drop policy if exists notification_channels_admin_all on public.notification_channels;
create policy notification_channels_admin_all on public.notification_channels for all to authenticated
using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin' and admin_user_id = auth.uid())
with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin' and admin_user_id = auth.uid());

grant select, update, delete on public.notifications to authenticated;
grant select, insert, update, delete on public.notification_preferences to authenticated;
grant select, insert, update, delete on public.notification_channels to authenticated;

-- Notifications are inserted by trusted database triggers. The notification event itself is
-- retained even if a channel is disabled; delivery workers must independently check both
-- the event preference and channel setting before sending an external message.
create or replace function public.create_store_notification(
  p_category text, p_event_type text, p_title text, p_description text,
  p_related_id uuid, p_dedupe_key text
) returns void
language plpgsql security definer set search_path = public as $$
declare v_admin uuid := auth.uid();
begin
  if v_admin is null then
    select admin_user_id into v_admin from public.notification_channels order by created_at limit 1;
  end if;
  if v_admin is not null then
    if exists (
      select 1 from public.notification_preferences
      where admin_user_id = v_admin and event_type = p_event_type and is_enabled = false
    ) then return; end if;
  end if;
  insert into public.notifications(admin_user_id,category,event_type,title,description,related_record_id,dedupe_key)
  values(v_admin,p_category,p_event_type,p_title,p_description,p_related_id,p_dedupe_key)
  on conflict (dedupe_key) do nothing;
end $$;
revoke all on function public.create_store_notification(text,text,text,text,uuid,text) from public, anon, authenticated;

-- Stock alert rows already represent the current active low/out-of-stock condition.
-- Only create a new notification when a condition first becomes active or is re-opened.
create or replace function public.notify_stock_alert_event()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_event text; v_title text; v_desc text; v_opened timestamptz;
begin
  if new.status <> 'active' then return new; end if;
  if tg_op = 'UPDATE' and old.status = 'active' then return new; end if;
  v_event := case when new.condition = 'out_of_stock' then 'out_of_stock' else 'low_stock' end;
  v_title := case when new.condition = 'out_of_stock' then 'Out of Stock Alert' else 'Low Stock Alert' end;
  v_desc := format('%s%s — %s available (threshold: %s).', new.item_name,
    case when coalesce(new.item_label,'') = '' then '' else ' · ' || new.item_label end,
    new.quantity, new.threshold);
  v_opened := coalesce(new.opened_at, now());
  perform public.create_store_notification('inventory',v_event,v_title,v_desc,new.item_id,
    'stock-alert:' || new.id::text || ':' || v_opened::text);
  return new;
end $$;
drop trigger if exists notifications_from_stock_alerts on public.stock_alerts;
create trigger notifications_from_stock_alerts after insert or update of status on public.stock_alerts
for each row execute function public.notify_stock_alert_event();

-- Stock additions and manual corrections are sourced from the existing append-only stock history.
create or replace function public.notify_stock_adjustment_event()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_event text; v_title text; v_desc text;
begin
  if new.reason = 'shop_sale' then return new; end if;
  if new.reason = 'new_stock_received' and new.adjustment_type = 'increase' then
    v_event := 'new_stock_added'; v_title := 'New Stock Added';
  else
    v_event := 'stock_adjusted'; v_title := 'Stock Quantity Updated';
  end if;
  v_desc := format('%s%s — quantity changed from %s to %s.',
    new.item_name, case when coalesce(new.item_label,'') = '' then '' else ' · ' || new.item_label end,
    new.previous_quantity, new.new_quantity);
  perform public.create_store_notification('inventory',v_event,v_title,v_desc,
    coalesce(new.variant_id,new.pre_owned_id),'stock-adjustment:' || new.id::text);
  return new;
end $$;
drop trigger if exists notifications_from_stock_adjustments on public.stock_adjustments;
create trigger notifications_from_stock_adjustments after insert on public.stock_adjustments
for each row execute function public.notify_stock_adjustment_event();

-- The sales table is the physical shop sales ledger. No online order events are created.
create or replace function public.notify_physical_shop_sale()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_desc text;
begin
  v_desc := format('%s%s — %s unit(s), LKR %s. Invoice %s.',
    new.product_name, case when coalesce(new.product_label,'') = '' then '' else ' · ' || new.product_label end,
    new.quantity, to_char(new.total_amount_lkr,'FM999,999,990.00'), new.invoice_no);
  perform public.create_store_notification('sales','shop_sale_recorded','New Shop Sale Recorded',
    v_desc,new.id,'shop-sale:' || new.id::text);
  return new;
end $$;
drop trigger if exists notifications_from_shop_sales on public.shop_sales;
create trigger notifications_from_shop_sales after insert on public.shop_sales
for each row execute function public.notify_physical_shop_sale();

-- Realtime is optional; enable it for the history table when publication exists.
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'notifications'
     ) then
    alter publication supabase_realtime add table public.notifications;
  end if;
exception when insufficient_privilege then
  raise notice 'Could not add notifications to supabase_realtime; enable it manually if desired.';
end $$;


-- Existing contact form currently writes to contact_messages (or falls back to the visitor's email app
-- when Supabase is disconnected). This creates the table with public INSERT-only access and admin-only reads.
create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (char_length(btrim(full_name)) between 2 and 120),
  email text not null check (email ~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]{2,}$'),
  subject text not null check (char_length(btrim(subject)) between 1 and 160),
  message text not null check (char_length(btrim(message)) between 10 and 2000),
  created_at timestamptz not null default now()
);
create index if not exists contact_messages_created_idx on public.contact_messages(created_at desc);
alter table public.contact_messages enable row level security;
drop policy if exists contact_messages_public_insert on public.contact_messages;
create policy contact_messages_public_insert on public.contact_messages for insert to anon, authenticated with check (true);
drop policy if exists contact_messages_admin_read on public.contact_messages;
create policy contact_messages_admin_read on public.contact_messages for select to authenticated
using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
grant insert on public.contact_messages to anon, authenticated;
grant select on public.contact_messages to authenticated;

create or replace function public.notify_new_contact_message()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.create_store_notification('customer','new_contact_submission','New Contact Form Submission',
    format('%s — %s',new.full_name,new.subject),new.id,'contact-message:' || new.id::text);
  return new;
end $$;
drop trigger if exists notifications_from_contact_messages on public.contact_messages;
create trigger notifications_from_contact_messages after insert on public.contact_messages
for each row execute function public.notify_new_contact_message();
