-- AFA STORE — Stock Management UUID/TEXT compatibility repair
-- Migration: 202611200004_stock_uuid_text_compatibility.sql
--
-- Inspected source migrations:
--   202611130001_admin_products_management.sql
--   202611130002_pre_owned_admin.sql
--   202611160001_stock_management.sql
--   202611170005_monthly_sales_financials.sql
--   202611180002_notifications.sql
--   202611200003_notification_integrations.sql
--
-- Canonical identifiers:
--   product_variants.id      UUID
--   pre_owned_products.id    TEXT
--
-- This migration is additive/data-preserving. It does not drop product rows, convert
-- pre_owned_products.id, disable RLS, or remove existing owner policies.
-- It is safe to run whether the failed stock migration created none, some, or all
-- of its objects. Existing UUID identifiers in historical stock/sales rows are
-- converted to their textual representation; their values are preserved.
--
-- IMPORTANT: apply this repair after the prerequisite product/pre-owned migrations.
-- Do not re-run the original 202611160001_stock_management.sql afterward.

-- ── 0. Verify the actual catalogue identifier types before touching stock objects ──
do $$
declare
  v_variant_type text;
  v_preowned_type text;
begin
  if to_regclass('public.product_variants') is null then
    raise exception 'Missing public.product_variants. Apply 202611130001_admin_products_management.sql first.';
  end if;
  if to_regclass('public.pre_owned_products') is null then
    raise exception 'Missing public.pre_owned_products. Apply 202611130002_pre_owned_admin.sql first.';
  end if;

  select format_type(a.atttypid, a.atttypmod)
    into v_variant_type
    from pg_attribute a
   where a.attrelid = 'public.product_variants'::regclass
     and a.attname = 'id' and not a.attisdropped;

  select format_type(a.atttypid, a.atttypmod)
    into v_preowned_type
    from pg_attribute a
   where a.attrelid = 'public.pre_owned_products'::regclass
     and a.attname = 'id' and not a.attisdropped;

  if v_variant_type <> 'uuid' then
    raise exception 'Expected product_variants.id to be UUID, found %.', v_variant_type;
  end if;
  if v_preowned_type <> 'text' then
    raise exception 'Expected pre_owned_products.id to remain TEXT, found %. This migration will not convert it.', v_preowned_type;
  end if;
end
$$;

-- Same trusted owner predicate used by the existing admin RLS policies.
create or replace function public.stock_is_owner()
returns boolean language sql stable set search_path = public as $$
  select coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false)
$$;

-- ── 1. Stock columns on the existing inventory tables ────────────────────────────
alter table public.product_variants
  add column if not exists stock_quantity integer not null default 0,
  add column if not exists low_stock_threshold integer not null default 5;

alter table public.pre_owned_products
  add column if not exists stock_quantity integer not null default 1,
  add column if not exists low_stock_threshold integer not null default 5;

do $$
begin
  if not exists (
    select 1 from pg_constraint
     where conrelid = 'public.product_variants'::regclass
       and conname = 'product_variants_stock_nonneg'
  ) then
    alter table public.product_variants
      add constraint product_variants_stock_nonneg check (stock_quantity >= 0) not valid;
  end if;

  if not exists (
    select 1 from pg_constraint
     where conrelid = 'public.product_variants'::regclass
       and conname = 'product_variants_threshold_nonneg'
  ) then
    alter table public.product_variants
      add constraint product_variants_threshold_nonneg check (low_stock_threshold >= 0) not valid;
  end if;

  if not exists (
    select 1 from pg_constraint
     where conrelid = 'public.pre_owned_products'::regclass
       and conname = 'pre_owned_stock_nonneg'
  ) then
    alter table public.pre_owned_products
      add constraint pre_owned_stock_nonneg check (stock_quantity is null or stock_quantity >= 0) not valid;
  end if;

  if not exists (
    select 1 from pg_constraint
     where conrelid = 'public.pre_owned_products'::regclass
       and conname = 'pre_owned_threshold_nonneg'
  ) then
    alter table public.pre_owned_products
      add constraint pre_owned_threshold_nonneg check (low_stock_threshold >= 0) not valid;
  end if;
end
$$;

-- ── 2. Stock adjustment history ──────────────────────────────────────────────────
create table if not exists public.stock_adjustments (
  id uuid primary key default gen_random_uuid(),
  item_type text not null check (item_type in ('new', 'pre_owned')),
  variant_id uuid,
  pre_owned_id text,
  item_name text not null,
  item_label text,
  category text,
  adjustment_type text not null check (adjustment_type in ('increase', 'decrease', 'set')),
  previous_quantity integer not null check (previous_quantity >= 0),
  quantity_change integer not null,
  new_quantity integer not null check (new_quantity >= 0),
  reason text not null check (reason in ('new_stock_received','shop_sale','damaged','missing','correction','returned','other')),
  reference_number text check (reference_number is null or char_length(reference_number) <= 60),
  notes text check (notes is null or char_length(notes) <= 200),
  performed_by uuid,
  performed_by_email text,
  created_at timestamptz not null default now(),
  check ((item_type = 'new' and pre_owned_id is null) or (item_type = 'pre_owned' and variant_id is null))
);

-- Complete any table that may have been left behind by a non-transactional failed attempt.
alter table public.stock_adjustments
  add column if not exists item_type text,
  add column if not exists variant_id uuid,
  add column if not exists pre_owned_id text,
  add column if not exists item_name text,
  add column if not exists item_label text,
  add column if not exists category text,
  add column if not exists adjustment_type text,
  add column if not exists previous_quantity integer,
  add column if not exists quantity_change integer,
  add column if not exists new_quantity integer,
  add column if not exists reason text,
  add column if not exists reference_number text,
  add column if not exists notes text,
  add column if not exists performed_by uuid,
  add column if not exists performed_by_email text,
  add column if not exists created_at timestamptz not null default now();

-- Drop only foreign keys attached to stock_adjustments.pre_owned_id. In particular,
-- this removes the failed UUID -> TEXT FK if it was created under another name.
do $$
declare
  v_attnum smallint;
  r record;
begin
  select attnum into v_attnum
    from pg_attribute
   where attrelid = 'public.stock_adjustments'::regclass
     and attname = 'pre_owned_id' and not attisdropped;

  for r in
    select c.conname
      from pg_constraint c
     where c.conrelid = 'public.stock_adjustments'::regclass
       and c.contype = 'f'
       and v_attnum = any(c.conkey)
  loop
    execute format('alter table public.stock_adjustments drop constraint %I', r.conname);
  end loop;
end
$$;

-- Preserve UUID history values as text; do not alter pre_owned_products.id.
do $$
declare v_type text;
begin
  select format_type(a.atttypid, a.atttypmod) into v_type
    from pg_attribute a
   where a.attrelid = 'public.stock_adjustments'::regclass
     and a.attname = 'pre_owned_id' and not a.attisdropped;
  if v_type <> 'text' then
    alter table public.stock_adjustments
      alter column pre_owned_id type text using pre_owned_id::text;
  end if;
end
$$;

-- Recreate/ensure the two correctly typed history foreign keys. NOT VALID preserves
-- historical rows if a product was already deleted; new writes are still checked.
do $$
declare
  v_variant_att smallint;
  v_preowned_att smallint;
begin
  select attnum into v_variant_att from pg_attribute
   where attrelid = 'public.stock_adjustments'::regclass and attname = 'variant_id' and not attisdropped;
  select attnum into v_preowned_att from pg_attribute
   where attrelid = 'public.stock_adjustments'::regclass and attname = 'pre_owned_id' and not attisdropped;

  if not exists (
    select 1 from pg_constraint c
     where c.conrelid = 'public.stock_adjustments'::regclass and c.contype = 'f'
       and c.confrelid = 'public.product_variants'::regclass
       and c.conkey = array[v_variant_att]::smallint[]
  ) then
    alter table public.stock_adjustments
      add constraint stock_adjustments_variant_id_fkey
      foreign key (variant_id) references public.product_variants(id) on delete set null not valid;
  end if;

  if not exists (
    select 1 from pg_constraint c
     where c.conrelid = 'public.stock_adjustments'::regclass and c.contype = 'f'
       and c.confrelid = 'public.pre_owned_products'::regclass
       and c.conkey = array[v_preowned_att]::smallint[]
  ) then
    alter table public.stock_adjustments
      add constraint stock_adjustments_pre_owned_id_fkey
      foreign key (pre_owned_id) references public.pre_owned_products(id) on delete set null not valid;
  end if;

  if not exists (
    select 1 from pg_constraint
     where conrelid = 'public.stock_adjustments'::regclass
       and conname = 'stock_adjustments_item_type_id_match'
  ) then
    alter table public.stock_adjustments
      add constraint stock_adjustments_item_type_id_match
      check (
        (item_type = 'new' and pre_owned_id is null)
        or (item_type = 'pre_owned' and variant_id is null)
      ) not valid;
  end if;
end
$$;

-- Validate each history FK when all existing references still point to a live row.
-- If historical orphan IDs exist, retain the NOT VALID FK (it still enforces all
-- future inserts/updates) and report the reason instead of deleting history.
do $$
declare
  v_fk_name text;
  v_has_orphans boolean;
begin
  select c.conname into v_fk_name
    from pg_constraint c
   where c.conrelid = 'public.stock_adjustments'::regclass
     and c.contype = 'f'
     and c.confrelid = 'public.product_variants'::regclass
   limit 1;

  if v_fk_name is not null then
    select exists (
      select 1 from public.stock_adjustments a
      left join public.product_variants v on v.id = a.variant_id
      where a.variant_id is not null and v.id is null
    ) into v_has_orphans;
    if not v_has_orphans then
      execute format('alter table public.stock_adjustments validate constraint %I', v_fk_name);
    else
      raise notice 'Variant history FK % remains NOT VALID because orphaned historical variant IDs exist; new writes remain enforced.', v_fk_name;
    end if;
  end if;

  v_fk_name := null;
  select c.conname into v_fk_name
    from pg_constraint c
   where c.conrelid = 'public.stock_adjustments'::regclass
     and c.contype = 'f'
     and c.confrelid = 'public.pre_owned_products'::regclass
   limit 1;

  if v_fk_name is not null then
    select exists (
      select 1 from public.stock_adjustments a
      left join public.pre_owned_products p on p.id = a.pre_owned_id
      where a.pre_owned_id is not null and p.id is null
    ) into v_has_orphans;
    if not v_has_orphans then
      execute format('alter table public.stock_adjustments validate constraint %I', v_fk_name);
    else
      raise notice 'Pre-owned history FK % remains NOT VALID because orphaned historical pre-owned IDs exist; new writes remain enforced.', v_fk_name;
    end if;
  end if;
end
$$;

create index if not exists stock_adjustments_created_idx
  on public.stock_adjustments (created_at desc);
create index if not exists stock_adjustments_variant_idx
  on public.stock_adjustments (variant_id) where variant_id is not null;
create index if not exists stock_adjustments_preowned_idx
  on public.stock_adjustments (pre_owned_id) where pre_owned_id is not null;

alter table public.stock_adjustments enable row level security;
do $$
begin
  if not exists (
    select 1 from pg_policies
     where schemaname = 'public' and tablename = 'stock_adjustments'
       and policyname = 'stock_adjustments_owner_read'
  ) then
    create policy stock_adjustments_owner_read on public.stock_adjustments
      for select to authenticated using (public.stock_is_owner());
  end if;
end
$$;
revoke all on public.stock_adjustments from anon, authenticated;
grant select on public.stock_adjustments to authenticated;

create or replace function public.stock_adjustments_immutable()
returns trigger language plpgsql set search_path = public as $$
begin
  raise exception 'Stock history is read-only.';
end
$$;

drop trigger if exists stock_adjustments_no_change on public.stock_adjustments;
create trigger stock_adjustments_no_change
  before update or delete on public.stock_adjustments
  for each row execute function public.stock_adjustments_immutable();

-- ── 3. Alerts use TEXT item_id as a tagged identifier for either catalogue ────────
create table if not exists public.stock_alerts (
  id uuid primary key default gen_random_uuid(),
  item_type text not null check (item_type in ('new', 'pre_owned')),
  item_id text not null,
  condition text not null check (condition in ('low_stock', 'out_of_stock')),
  status text not null default 'active' check (status in ('active', 'resolved')),
  item_name text not null,
  item_label text,
  category text,
  quantity integer not null,
  threshold integer not null,
  opened_at timestamptz not null default now(),
  resolved_at timestamptz,
  updated_at timestamptz not null default now(),
  unique (item_type, item_id, condition)
);

alter table public.stock_alerts
  add column if not exists item_type text,
  add column if not exists item_id text,
  add column if not exists condition text,
  add column if not exists status text not null default 'active',
  add column if not exists item_name text,
  add column if not exists item_label text,
  add column if not exists category text,
  add column if not exists quantity integer,
  add column if not exists threshold integer,
  add column if not exists opened_at timestamptz not null default now(),
  add column if not exists resolved_at timestamptz,
  add column if not exists updated_at timestamptz not null default now();

do $$
declare v_type text;
begin
  select format_type(a.atttypid, a.atttypmod) into v_type
    from pg_attribute a
   where a.attrelid = 'public.stock_alerts'::regclass
     and a.attname = 'item_id' and not a.attisdropped;
  if v_type <> 'text' then
    alter table public.stock_alerts alter column item_id type text using item_id::text;
  end if;

  if exists (select 1 from public.stock_alerts where item_id is null) then
    raise exception 'stock_alerts.item_id contains NULL rows; resolve those rows before applying this repair.';
  end if;
  alter table public.stock_alerts alter column item_id set not null;

  if not exists (
    select 1 from pg_constraint
     where conrelid = 'public.stock_alerts'::regclass
       and conname = 'stock_alerts_item_identity_unique'
  ) then
    if not exists (
      select 1 from pg_constraint c
       where c.conrelid = 'public.stock_alerts'::regclass and c.contype = 'u'
         and (
           select array_agg(a.attname order by a.attname)
             from unnest(c.conkey) k(attnum)
             join pg_attribute a on a.attrelid = c.conrelid and a.attnum = k.attnum
         ) = array['condition','item_id','item_type']::name[]
    ) then
      alter table public.stock_alerts
        add constraint stock_alerts_item_identity_unique unique (item_type, item_id, condition);
    end if;
  end if;
end
$$;

create index if not exists stock_alerts_active_idx
  on public.stock_alerts (status, condition, quantity);
create index if not exists stock_alerts_item_idx
  on public.stock_alerts (item_type, item_id);

alter table public.stock_alerts enable row level security;
do $$
begin
  if not exists (
    select 1 from pg_policies
     where schemaname = 'public' and tablename = 'stock_alerts'
       and policyname = 'stock_alerts_owner_read'
  ) then
    create policy stock_alerts_owner_read on public.stock_alerts
      for select to authenticated using (public.stock_is_owner());
  end if;
end
$$;
revoke all on public.stock_alerts from anon, authenticated;
grant select on public.stock_alerts to authenticated;

-- ── 4. Physical shop sales retain the item ID as TEXT for either catalogue ────────
create table if not exists public.shop_sales (
  id uuid primary key default gen_random_uuid(),
  invoice_no text not null unique,
  item_type text not null check (item_type in ('new','pre_owned')),
  item_id text not null,
  product_name text not null,
  product_label text,
  category text,
  quantity integer not null check (quantity > 0),
  unit_price_lkr numeric(14,2) not null check (unit_price_lkr > 0),
  unit_purchase_cost_lkr numeric(14,2) check (unit_purchase_cost_lkr is null or unit_purchase_cost_lkr >= 0),
  total_amount_lkr numeric(14,2) not null check (total_amount_lkr > 0),
  customer text check (customer is null or char_length(customer) <= 120),
  notes text check (notes is null or char_length(notes) <= 200),
  sold_at timestamptz not null default now(),
  recorded_by uuid,
  recorded_by_email text,
  status text not null default 'completed' check (status in ('completed','cancelled')),
  cancelled_at timestamptz,
  cancelled_reason text,
  corrected_at timestamptz,
  updated_at timestamptz not null default now()
);

alter table public.shop_sales
  add column if not exists item_type text,
  add column if not exists item_id text,
  add column if not exists unit_purchase_cost_lkr numeric(14,2),
  add column if not exists status text not null default 'completed',
  add column if not exists cancelled_at timestamptz,
  add column if not exists cancelled_reason text,
  add column if not exists corrected_at timestamptz,
  add column if not exists updated_at timestamptz not null default now();

do $$
declare v_type text;
begin
  select format_type(a.atttypid, a.atttypmod) into v_type
    from pg_attribute a
   where a.attrelid = 'public.shop_sales'::regclass
     and a.attname = 'item_id' and not a.attisdropped;
  if v_type <> 'text' then
    alter table public.shop_sales alter column item_id type text using item_id::text;
  end if;
  if exists (select 1 from public.shop_sales where item_id is null) then
    raise exception 'shop_sales.item_id contains NULL rows; resolve those rows before applying this repair.';
  end if;
  alter table public.shop_sales alter column item_id set not null;
end
$$;

create index if not exists shop_sales_sold_at_idx on public.shop_sales (sold_at desc);
create index if not exists shop_sales_item_idx on public.shop_sales (item_type, item_id);

alter table public.shop_sales enable row level security;
do $$
begin
  if not exists (
    select 1 from pg_policies
     where schemaname = 'public' and tablename = 'shop_sales'
       and policyname = 'shop_sales_owner_read'
  ) then
    create policy shop_sales_owner_read on public.shop_sales
      for select to authenticated using (public.stock_is_owner());
  end if;
end
$$;
revoke all on public.shop_sales from anon, authenticated;
grant select on public.shop_sales to authenticated;

-- ── 5. Owner predicate is defined before the RLS policies above. ────────────────

-- ── 6. Alerts: cast both catalogue IDs to TEXT at the polymorphic boundary ─────────
create or replace function public.sync_stock_alert()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_type text := tg_argv[0];
  v_name text;
  v_label text;
  v_cat text;
  v_live boolean := true;
  v_qty integer;
  v_thr integer;
  v_want text;
  v_item_id text;
begin
  if tg_op = 'DELETE' then
    delete from public.stock_alerts
     where item_type = v_type and item_id = old.id::text;
    return old;
  end if;

  v_item_id := new.id::text;
  v_qty := coalesce(new.stock_quantity, 0);
  v_thr := coalesce(new.low_stock_threshold, 5);

  if v_type = 'new' then
    select p.name, p.category, coalesce(p.status, 'draft') <> 'archived'
      into v_name, v_cat, v_live
      from public.products p where p.id = new.product_id;
    v_label := concat_ws(' • ', nullif(new.variant_label, ''), nullif(new.colour_name, ''));
    v_live := coalesce(v_live, false) and coalesce(new.is_available, true);
  elsif v_type = 'pre_owned' then
    v_name := new.name;
    v_cat := 'iphone';
    v_label := concat_ws(' • ', nullif(new.storage, ''), nullif(new.color, ''));
    v_live := coalesce(new.status, 'draft') <> 'archived'
      and coalesce(new.availability, 'in_stock') <> 'sold';
  else
    raise exception 'Unknown stock alert item type: %', v_type;
  end if;

  v_want := case
    when not v_live then null
    when v_qty = 0 then 'out_of_stock'
    when v_qty <= v_thr then 'low_stock'
    else null
  end;

  update public.stock_alerts
     set status = 'resolved', resolved_at = now(), updated_at = now()
   where item_type = v_type and item_id = v_item_id
     and status = 'active' and condition is distinct from v_want;

  if v_want is not null then
    insert into public.stock_alerts
      (item_type, item_id, condition, item_name, item_label, category, quantity, threshold)
    values
      (v_type, v_item_id, v_want, coalesce(v_name, ''), v_label, v_cat, v_qty, v_thr)
    on conflict (item_type, item_id, condition) do update
      set status = 'active',
          item_name = excluded.item_name,
          item_label = excluded.item_label,
          category = excluded.category,
          quantity = excluded.quantity,
          threshold = excluded.threshold,
          opened_at = case when public.stock_alerts.status = 'resolved' then now()
                           else public.stock_alerts.opened_at end,
          resolved_at = null,
          updated_at = now();
  end if;
  return new;
end
$$;

drop trigger if exists variant_stock_alert on public.product_variants;
create trigger variant_stock_alert
  after insert or delete or update of stock_quantity, low_stock_threshold, is_available, variant_label, colour_name
  on public.product_variants
  for each row execute function public.sync_stock_alert('new');

drop trigger if exists preowned_stock_alert on public.pre_owned_products;
create trigger preowned_stock_alert
  after insert or delete or update of stock_quantity, low_stock_threshold, availability, status, name, storage, color
  on public.pre_owned_products
  for each row execute function public.sync_stock_alert('pre_owned');

create or replace function public.resync_variant_alerts()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.product_variants
     set stock_quantity = stock_quantity
   where product_id = new.id;
  return new;
end
$$;

drop trigger if exists product_resync_alerts on public.products;
create trigger product_resync_alerts
  after update of status, name on public.products
  for each row execute function public.resync_variant_alerts();

-- ── 7. Atomic stock adjustment: TEXT argument accepts both UUID and TEXT IDs ──────
-- The frontend already sends IDs as JavaScript strings. New-item IDs are validated
-- and cast to UUID inside this function; pre-owned IDs are compared as TEXT.
drop function if exists public.adjust_stock(text, uuid, text, integer, text, text, text);

create or replace function public.adjust_stock(
  p_item_type text,
  p_item_id text,
  p_adjustment_type text,
  p_quantity integer,
  p_reason text,
  p_reference text default null,
  p_notes text default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_prev integer;
  v_new integer;
  v_name text;
  v_label text;
  v_cat text;
  v_avail text;
  v_hist uuid;
  v_variant_id uuid;
  v_ref text := nullif(btrim(coalesce(p_reference, '')), '');
  v_notes text := nullif(btrim(coalesce(p_notes, '')), '');
begin
  if not public.stock_is_owner() then
    raise exception 'Only the store owner can adjust stock.' using errcode = '42501';
  end if;
  if p_item_type is null or p_item_type not in ('new', 'pre_owned') then raise exception 'Unknown product type.'; end if;
  if p_item_id is null or btrim(p_item_id) = '' then raise exception 'A product ID is required.'; end if;
  if p_adjustment_type is null or p_adjustment_type not in ('increase', 'decrease', 'set') then raise exception 'Unknown adjustment type.'; end if;
  if p_quantity is null or p_quantity < 0
     or (p_adjustment_type <> 'set' and p_quantity = 0) then
    raise exception 'Enter a valid quantity.';
  end if;
  if p_reason is null or p_reason not in ('new_stock_received','shop_sale','damaged','missing','correction','returned','other') then
    raise exception 'Choose an adjustment reason.';
  end if;
  if v_notes is not null and char_length(v_notes) > 200 then raise exception 'Notes are limited to 200 characters.'; end if;
  if v_ref is not null and char_length(v_ref) > 60 then raise exception 'Reference number is too long.'; end if;

  if p_item_type = 'new' then
    begin
      v_variant_id := p_item_id::uuid;
    exception when invalid_text_representation then
      raise exception 'The new-product variant ID must be a valid UUID.';
    end;

    select coalesce(v.stock_quantity, 0), p.name,
           concat_ws(' • ', nullif(v.variant_label, ''), nullif(v.colour_name, '')),
           p.category
      into v_prev, v_name, v_label, v_cat
      from public.product_variants v
      join public.products p on p.id = v.product_id
     where v.id = v_variant_id
     for update of v;
  else
    select coalesce(ph.stock_quantity, 0), ph.name,
           concat_ws(' • ', nullif(ph.storage, ''), nullif(ph.color, '')),
           'iphone', ph.availability
      into v_prev, v_name, v_label, v_cat, v_avail
      from public.pre_owned_products ph
     where ph.id = p_item_id
     for update;
  end if;

  if not found then raise exception 'That product no longer exists.'; end if;

  v_new := case p_adjustment_type
    when 'increase' then v_prev + p_quantity
    when 'decrease' then v_prev - p_quantity
    else p_quantity
  end;
  if v_new < 0 then
    raise exception 'Stock cannot go below zero (current stock is %).', v_prev;
  end if;

  if p_item_type = 'new' then
    update public.product_variants set stock_quantity = v_new where id = v_variant_id;
  else
    update public.pre_owned_products
       set stock_quantity = v_new,
           availability = case
             when v_new > 0 and v_avail = 'sold' then 'in_stock'
             when v_new = 0 and v_avail = 'in_stock' and p_reason = 'shop_sale' then 'sold'
             else availability
           end
     where id = p_item_id;
  end if;

  insert into public.stock_adjustments (
    item_type, variant_id, pre_owned_id, item_name, item_label, category,
    adjustment_type, previous_quantity, quantity_change, new_quantity,
    reason, reference_number, notes, performed_by, performed_by_email
  ) values (
    p_item_type,
    case when p_item_type = 'new' then v_variant_id else null::uuid end,
    case when p_item_type = 'pre_owned' then p_item_id else null::text end,
    v_name, nullif(v_label, ''), v_cat,
    p_adjustment_type, v_prev, v_new - v_prev, v_new,
    p_reason, v_ref, v_notes, auth.uid(), auth.jwt() ->> 'email'
  )
  returning id into v_hist;

  return jsonb_build_object(
    'history_id', v_hist,
    'previous_quantity', v_prev,
    'quantity_change', v_new - v_prev,
    'new_quantity', v_new
  );
end
$$;

revoke all on function public.adjust_stock(text, text, text, integer, text, text, text) from public, anon;
grant execute on function public.adjust_stock(text, text, text, integer, text, text, text) to authenticated;

-- ── 8. Shop sale RPCs: both legacy and purchase-cost signatures now accept TEXT IDs ─
drop function if exists public.record_shop_sale(text, uuid, integer, numeric, text, text);
drop function if exists public.record_shop_sale(text, uuid, integer, numeric, numeric, text, text);

create or replace function public._record_shop_sale(
  p_item_type text,
  p_item_id text,
  p_quantity integer,
  p_unit_price_lkr numeric,
  p_unit_purchase_cost_lkr numeric,
  p_customer text,
  p_notes text
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_adjust jsonb;
  v_hist public.stock_adjustments%rowtype;
  v_sale public.shop_sales%rowtype;
  v_invoice text := 'SALE-' ||
    to_char(now() at time zone 'Asia/Colombo', 'YYYYMMDD') || '-' ||
    upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
begin
  if not public.stock_is_owner() then
    raise exception 'Only the store owner can record shop sales.' using errcode = '42501';
  end if;
  if p_item_type is null or p_item_type not in ('new', 'pre_owned') then raise exception 'Unknown product type.'; end if;
  if p_item_id is null or btrim(p_item_id) = '' then raise exception 'A product ID is required.'; end if;
  if p_quantity is null or p_quantity < 1 then raise exception 'Quantity must be at least one.'; end if;
  if p_unit_price_lkr is null or p_unit_price_lkr <= 0 then raise exception 'Enter a valid selling price.'; end if;
  if p_unit_purchase_cost_lkr is not null and p_unit_purchase_cost_lkr < 0 then
    raise exception 'Enter a valid unit purchase cost.';
  end if;
  if char_length(coalesce(p_customer, '')) > 120 then raise exception 'Customer details are limited to 120 characters.'; end if;
  if char_length(coalesce(p_notes, '')) > 200 then raise exception 'Sale notes are limited to 200 characters.'; end if;

  v_adjust := public.adjust_stock(
    p_item_type, p_item_id, 'decrease', p_quantity, 'shop_sale',
    v_invoice, nullif(btrim(coalesce(p_notes, '')), '')
  );
  select * into v_hist
    from public.stock_adjustments
   where id = (v_adjust ->> 'history_id')::uuid;

  insert into public.shop_sales (
    invoice_no, item_type, item_id, product_name, product_label, category,
    quantity, unit_price_lkr, unit_purchase_cost_lkr, total_amount_lkr,
    customer, notes, recorded_by, recorded_by_email
  ) values (
    v_invoice, p_item_type, p_item_id, v_hist.item_name, v_hist.item_label, v_hist.category,
    p_quantity, p_unit_price_lkr, p_unit_purchase_cost_lkr,
    round(p_quantity * p_unit_price_lkr, 2),
    nullif(btrim(coalesce(p_customer, '')), ''),
    nullif(btrim(coalesce(p_notes, '')), ''),
    auth.uid(), auth.jwt() ->> 'email'
  )
  returning * into v_sale;

  return to_jsonb(v_sale);
end
$$;

revoke all on function public._record_shop_sale(text, text, integer, numeric, numeric, text, text) from public, anon, authenticated;

-- Six-argument legacy RPC remains available for any older caller that does not
-- provide a purchase-cost snapshot. The newer seven-argument frontend call is kept.
create or replace function public.record_shop_sale(
  p_item_type text,
  p_item_id text,
  p_quantity integer,
  p_unit_price_lkr numeric,
  p_customer text default null,
  p_notes text default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  return public._record_shop_sale(
    p_item_type, p_item_id, p_quantity, p_unit_price_lkr, null, p_customer, p_notes
  );
end
$$;

create or replace function public.record_shop_sale(
  p_item_type text,
  p_item_id text,
  p_quantity integer,
  p_unit_price_lkr numeric,
  p_unit_purchase_cost_lkr numeric,
  p_customer text default null,
  p_notes text default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if p_unit_purchase_cost_lkr is null or p_unit_purchase_cost_lkr < 0 then
    raise exception 'Enter a valid unit purchase cost.';
  end if;
  return public._record_shop_sale(
    p_item_type, p_item_id, p_quantity, p_unit_price_lkr,
    p_unit_purchase_cost_lkr, p_customer, p_notes
  );
end
$$;

revoke all on function public.record_shop_sale(text, text, integer, numeric, text, text) from public, anon;
revoke all on function public.record_shop_sale(text, text, integer, numeric, numeric, text, text) from public, anon;
grant execute on function public.record_shop_sale(text, text, integer, numeric, text, text) to authenticated;
grant execute on function public.record_shop_sale(text, text, integer, numeric, numeric, text, text) to authenticated;

-- Keep the owner-only sales summary aligned with the later cancellation migration.
create or replace function public.shop_sales_summary(p_from timestamptz, p_to timestamptz)
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v jsonb;
begin
  if not public.stock_is_owner() then
    raise exception 'Only the store owner can view shop sales.' using errcode = '42501';
  end if;
  select jsonb_build_object(
    'total_revenue', coalesce(sum(total_amount_lkr), 0),
    'units_sold', coalesce(sum(quantity), 0),
    'average_sale', coalesce(avg(total_amount_lkr), 0),
    'sales_count', count(*)
  ) into v
    from public.shop_sales
   where sold_at >= p_from and sold_at < p_to and status <> 'cancelled';
  return v;
end
$$;
revoke all on function public.shop_sales_summary(timestamptz, timestamptz) from public, anon;
grant execute on function public.shop_sales_summary(timestamptz, timestamptz) to authenticated;

-- ── 9. Notification compatibility for TEXT item IDs ─────────────────────────────
-- The notification migrations store related_record_id as UUID. Keep that existing
-- schema and the existing UUID function intact. This TEXT overload is installed
-- even if the notification migrations have not run yet; it delegates dynamically
-- once the original UUID function exists. Non-UUID pre-owned IDs remain in the
-- dedupe key/description and use NULL for related_record_id (no invalid cast).
create or replace function public.create_store_notification(
  p_category text,
  p_event_type text,
  p_title text,
  p_description text,
  p_related_id text,
  p_dedupe_key text
) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_related_uuid uuid;
begin
  if to_regprocedure('public.create_store_notification(text,text,text,text,uuid,text)') is null then
    -- The notification schema is not installed yet. The stock operation itself
    -- must remain functional; the notification migration can be applied later.
    return;
  end if;

  if p_related_id is not null
     and p_related_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    v_related_uuid := p_related_id::uuid;
  end if;

  execute
    'select public.create_store_notification($1,$2,$3,$4,$5,$6)'
    using p_category, p_event_type, p_title, p_description, v_related_uuid, p_dedupe_key;
end
$$;
revoke all on function public.create_store_notification(text,text,text,text,text,text) from public, anon, authenticated;

-- Fix the UUID/TEXT coalesce and equality expressions in the inventory notification
-- trigger functions installed by 202611180002_notifications.sql / 202611200003_notification_integrations.sql.
create or replace function public.notify_stock_adjustment_event()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_event text;
  v_title text;
  v_desc text;
  v_related_id text;
begin
  if new.reason = 'shop_sale' then return new; end if;
  if new.reason = 'returned' and coalesce(new.reference_number, '') like 'SALE-%' then return new; end if;

  if new.reason = 'new_stock_received' and new.adjustment_type = 'increase' then
    v_event := 'new_stock_added';
    v_title := 'New Stock Added';
  else
    v_event := 'stock_adjusted';
    v_title := 'Stock Quantity Updated';
  end if;

  v_desc := format('%s%s — quantity changed from %s to %s.',
    new.item_name,
    case when coalesce(new.item_label, '') = '' then '' else ' · ' || new.item_label end,
    new.previous_quantity, new.new_quantity);

  v_related_id := case
    when new.variant_id is not null then new.variant_id::text
    else new.pre_owned_id
  end;

  if to_regprocedure('public.create_store_notification(text,text,text,text,text,text)') is not null then
    perform public.create_store_notification(
      'inventory', v_event, v_title, v_desc, v_related_id, 'stock-adjustment:' || new.id::text
    );
  elsif to_regprocedure('public.create_store_notification(text,text,text,text,uuid,text)') is not null then
    perform public.create_store_notification(
      'inventory', v_event, v_title, v_desc,
      case when v_related_id ~* '^[0-9a-f-]{36}$' then v_related_id::uuid else null end,
      'stock-adjustment:' || new.id::text
    );
  end if;
  return new;
end
$$;

create or replace function public.notify_direct_stock_change()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_type text := tg_argv[0];
  v_old integer := coalesce(old.stock_quantity, 0);
  v_new integer := coalesce(new.stock_quantity, 0);
  v_name text;
  v_label text;
  v_logged boolean;
  v_related_id text := new.id::text;
begin
  if v_old = v_new then return null; end if;

  if v_type = 'new' then
    select exists (
      select 1 from public.stock_adjustments a
       where a.created_at = now()
         and a.previous_quantity = v_old and a.new_quantity = v_new
         and a.variant_id = new.id
    ) into v_logged;
  elsif v_type = 'pre_owned' then
    select exists (
      select 1 from public.stock_adjustments a
       where a.created_at = now()
         and a.previous_quantity = v_old and a.new_quantity = v_new
         and a.pre_owned_id = new.id::text
    ) into v_logged;
  else
    raise exception 'Unknown stock item type: %', v_type;
  end if;

  if v_logged then return null; end if;

  if v_type = 'new' then
    select p.name into v_name from public.products p where p.id = new.product_id;
    v_label := concat_ws(' · ', nullif(new.variant_label, ''), nullif(new.colour_name, ''));
  elsif v_type = 'pre_owned' then
    v_name := new.name;
    v_label := concat_ws(' · ', nullif(new.storage, ''), nullif(new.color, ''));
  else
    raise exception 'Unknown stock item type: %', v_type;
  end if;

  if to_regprocedure('public.create_store_notification(text,text,text,text,text,text)') is not null then
    perform public.create_store_notification(
      'inventory', 'stock_adjusted', 'Stock Quantity Updated',
      format('%s%s — quantity changed from %s to %s.',
        coalesce(v_name, 'Product'),
        case when coalesce(v_label, '') = '' then '' else ' · ' || v_label end,
        v_old, v_new),
      v_related_id,
      'stock-direct:' || v_related_id || ':' || txid_current()::text || ':' || v_old::text || ':' || v_new::text
    );
  elsif to_regprocedure('public.create_store_notification(text,text,text,text,uuid,text)') is not null then
    perform public.create_store_notification(
      'inventory', 'stock_adjusted', 'Stock Quantity Updated',
      format('%s%s — quantity changed from %s to %s.',
        coalesce(v_name, 'Product'),
        case when coalesce(v_label, '') = '' then '' else ' · ' || v_label end,
        v_old, v_new),
      case when v_related_id ~* '^[0-9a-f-]{36}$' then v_related_id::uuid else null end,
      'stock-direct:' || v_related_id || ':' || txid_current()::text || ':' || v_old::text || ':' || v_new::text
    );
  end if;
  return null;
end
$$;

-- Existing notification triggers (if installed) now execute the corrected bodies above.
-- The direct-stock triggers are recreated only when the notification integration is present.
do $$
begin
  if to_regclass('public.notifications') is not null then
    drop trigger if exists notify_variant_direct_stock on public.product_variants;
    create constraint trigger notify_variant_direct_stock
      after update of stock_quantity on public.product_variants
      deferrable initially deferred for each row
      when (old.stock_quantity is distinct from new.stock_quantity)
      execute function public.notify_direct_stock_change('new');

    drop trigger if exists notify_preowned_direct_stock on public.pre_owned_products;
    create constraint trigger notify_preowned_direct_stock
      after update of stock_quantity on public.pre_owned_products
      deferrable initially deferred for each row
      when (old.stock_quantity is distinct from new.stock_quantity)
      execute function public.notify_direct_stock_change('pre_owned');
  end if;
end
$$;

-- Backfill by re-touching only the existing quantity columns. The alert triggers
-- calculate current state from the real rows and upsert one row per item/condition.
update public.product_variants set stock_quantity = stock_quantity;
update public.pre_owned_products set stock_quantity = stock_quantity;

-- Ask PostgREST to refresh its function/column schema cache after the RPC signature change.
notify pgrst, 'reload schema';

-- End of migration.
