-- AFA STORE — Stock Management module
-- Additive only: no existing table is dropped, no existing RLS policy is disabled, no data is inserted.
-- Assumes product_variants.id / pre_owned_products.id are uuid (as used by the storefront and admin services).

-- ───────────────────────── owner check (same claim the existing policies use) ─────────────────────────
create or replace function public.stock_is_owner() returns boolean
language sql stable as $$ select coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false) $$;

-- ───────────────────────── per-item low-stock threshold ─────────────────────────
alter table public.product_variants   add column if not exists low_stock_threshold integer not null default 5 check (low_stock_threshold >= 0);
alter table public.pre_owned_products add column if not exists low_stock_threshold integer not null default 5 check (low_stock_threshold >= 0);

-- Stock can never be negative.
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'product_variants_stock_nonneg') then
    alter table public.product_variants add constraint product_variants_stock_nonneg check (stock_quantity >= 0) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'pre_owned_stock_nonneg') then
    alter table public.pre_owned_products add constraint pre_owned_stock_nonneg check (stock_quantity is null or stock_quantity >= 0) not valid;
  end if;
end $$;

-- ───────────────────────── stock history (append-only) ─────────────────────────
create table if not exists public.stock_adjustments (
  id                 uuid primary key default gen_random_uuid(),
  item_type          text not null check (item_type in ('new', 'pre_owned')),
  variant_id         uuid references public.product_variants(id)   on delete set null,
  pre_owned_id       uuid references public.pre_owned_products(id) on delete set null,
  -- Snapshot so the record stays readable if the product is later renamed, archived or deleted.
  item_name          text not null,
  item_label         text,
  category           text,
  adjustment_type    text not null check (adjustment_type in ('increase', 'decrease', 'set')),
  previous_quantity  integer not null check (previous_quantity >= 0),
  quantity_change    integer not null,
  new_quantity       integer not null check (new_quantity >= 0),
  reason             text not null check (reason in ('new_stock_received','shop_sale','damaged','missing','correction','returned','other')),
  reference_number   text check (reference_number is null or char_length(reference_number) <= 60),
  notes              text check (notes is null or char_length(notes) <= 200),
  performed_by       uuid,
  performed_by_email text,
  created_at         timestamptz not null default now(),
  check ((item_type = 'new' and pre_owned_id is null) or (item_type = 'pre_owned' and variant_id is null))
);
create index if not exists stock_adjustments_created_idx  on public.stock_adjustments (created_at desc);
create index if not exists stock_adjustments_variant_idx  on public.stock_adjustments (variant_id)   where variant_id is not null;
create index if not exists stock_adjustments_preowned_idx on public.stock_adjustments (pre_owned_id) where pre_owned_id is not null;

alter table public.stock_adjustments enable row level security;
drop policy if exists stock_adjustments_owner_read on public.stock_adjustments;
create policy stock_adjustments_owner_read on public.stock_adjustments for select to authenticated using (public.stock_is_owner());
-- No insert/update/delete policies: rows are written only by adjust_stock() and can never be edited or removed.
revoke all on public.stock_adjustments from anon, authenticated;
grant select on public.stock_adjustments to authenticated;

create or replace function public.stock_adjustments_immutable() returns trigger language plpgsql as $$
begin raise exception 'Stock history is read-only.'; end $$;
drop trigger if exists stock_adjustments_no_change on public.stock_adjustments;
create trigger stock_adjustments_no_change before update or delete on public.stock_adjustments
  for each row execute function public.stock_adjustments_immutable();

-- ───────────────────────── low-stock alerts (one row per item + condition) ─────────────────────────
create table if not exists public.stock_alerts (
  id          uuid primary key default gen_random_uuid(),
  item_type   text not null check (item_type in ('new', 'pre_owned')),
  item_id     uuid not null,
  condition   text not null check (condition in ('low_stock', 'out_of_stock')),
  status      text not null default 'active' check (status in ('active', 'resolved')),
  item_name   text not null,
  item_label  text,
  category    text,
  quantity    integer not null,
  threshold   integer not null,
  opened_at   timestamptz not null default now(),
  resolved_at timestamptz,
  updated_at  timestamptz not null default now(),
  unique (item_type, item_id, condition)          -- never more than one alert per product and condition
);
create index if not exists stock_alerts_active_idx on public.stock_alerts (status, condition, quantity);

alter table public.stock_alerts enable row level security;
drop policy if exists stock_alerts_owner_read on public.stock_alerts;
create policy stock_alerts_owner_read on public.stock_alerts for select to authenticated using (public.stock_is_owner());
revoke all on public.stock_alerts from anon, authenticated;
grant select on public.stock_alerts to authenticated;

-- Opens, updates, resolves and re-opens alerts whenever stock, threshold or availability changes.
create or replace function public.sync_stock_alert() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_type text := tg_argv[0];
  v_name text; v_label text; v_cat text; v_live boolean := true;
  v_qty integer; v_thr integer; v_want text;
begin
  if tg_op = 'DELETE' then
    delete from stock_alerts where item_type = v_type and item_id = old.id;
    return old;
  end if;

  v_qty := coalesce(new.stock_quantity, 0);
  v_thr := coalesce(new.low_stock_threshold, 5);

  if v_type = 'new' then
    select p.name, p.category, coalesce(p.status, 'draft') <> 'archived' into v_name, v_cat, v_live
      from products p where p.id = new.product_id;
    v_label := concat_ws(' • ', nullif(new.variant_label, ''), nullif(new.colour_name, ''));
    v_live  := coalesce(v_live, false) and coalesce(new.is_available, true);
  else
    v_name  := new.name;
    v_cat   := 'iphone';
    v_label := concat_ws(' • ', nullif(new.storage, ''), nullif(new.color, ''));
    -- Sold or archived phones are not stock the owner needs to reorder.
    v_live  := coalesce(new.status, 'draft') <> 'archived' and coalesce(new.availability, 'in_stock') <> 'sold';
  end if;

  v_want := case when not v_live then null when v_qty = 0 then 'out_of_stock' when v_qty <= v_thr then 'low_stock' else null end;

  update stock_alerts set status = 'resolved', resolved_at = now(), updated_at = now()
   where item_type = v_type and item_id = new.id and status = 'active' and condition is distinct from v_want;

  if v_want is not null then
    insert into stock_alerts (item_type, item_id, condition, item_name, item_label, category, quantity, threshold)
    values (v_type, new.id, v_want, coalesce(v_name, ''), v_label, v_cat, v_qty, v_thr)
    on conflict (item_type, item_id, condition) do update
      set status      = 'active',
          item_name   = excluded.item_name, item_label = excluded.item_label, category = excluded.category,
          quantity    = excluded.quantity,  threshold  = excluded.threshold,
          opened_at   = case when stock_alerts.status = 'resolved' then now() else stock_alerts.opened_at end,  -- re-open
          resolved_at = null,
          updated_at  = now();
  end if;
  return new;
end $$;

drop trigger if exists variant_stock_alert on public.product_variants;
create trigger variant_stock_alert after insert or delete or update of stock_quantity, low_stock_threshold, is_available, variant_label
  on public.product_variants for each row execute function public.sync_stock_alert('new');

drop trigger if exists preowned_stock_alert on public.pre_owned_products;
create trigger preowned_stock_alert after insert or delete or update of stock_quantity, low_stock_threshold, availability, status, name, storage, color
  on public.pre_owned_products for each row execute function public.sync_stock_alert('pre_owned');

-- Archiving / restoring / renaming a product re-evaluates its variants.
create or replace function public.resync_variant_alerts() returns trigger language plpgsql security definer set search_path = public as $$
begin
  update product_variants set stock_quantity = stock_quantity where product_id = new.id;
  return new;
end $$;
drop trigger if exists product_resync_alerts on public.products;
create trigger product_resync_alerts after update of status, name on public.products
  for each row execute function public.resync_variant_alerts();

-- ───────────────────────── atomic stock adjustment ─────────────────────────
create or replace function public.adjust_stock(
  p_item_type text, p_item_id uuid, p_adjustment_type text, p_quantity integer,
  p_reason text, p_reference text default null, p_notes text default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_prev integer; v_new integer; v_name text; v_label text; v_cat text; v_avail text; v_hist uuid;
  v_ref text := nullif(btrim(coalesce(p_reference, '')), '');
  v_notes text := nullif(btrim(coalesce(p_notes, '')), '');
begin
  if not public.stock_is_owner() then raise exception 'Only the store owner can adjust stock.' using errcode = '42501'; end if;
  if p_item_type not in ('new', 'pre_owned') then raise exception 'Unknown product type.'; end if;
  if p_adjustment_type not in ('increase', 'decrease', 'set') then raise exception 'Unknown adjustment type.'; end if;
  if p_quantity is null or p_quantity < 0 or (p_adjustment_type <> 'set' and p_quantity = 0) then raise exception 'Enter a valid quantity.'; end if;
  if p_reason not in ('new_stock_received','shop_sale','damaged','missing','correction','returned','other') then raise exception 'Choose an adjustment reason.'; end if;
  if v_notes is not null and char_length(v_notes) > 200 then raise exception 'Notes are limited to 200 characters.'; end if;
  if v_ref is not null and char_length(v_ref) > 60 then raise exception 'Reference number is too long.'; end if;

  if p_item_type = 'new' then
    select coalesce(v.stock_quantity, 0), p.name, concat_ws(' • ', nullif(v.variant_label, ''), nullif(v.colour_name, '')), p.category
      into v_prev, v_name, v_label, v_cat
      from product_variants v join products p on p.id = v.product_id
     where v.id = p_item_id for update of v;
  else
    select coalesce(stock_quantity, 0), name, concat_ws(' • ', nullif(storage, ''), nullif(color, '')), 'iphone', availability
      into v_prev, v_name, v_label, v_cat, v_avail
      from pre_owned_products where id = p_item_id for update;
  end if;
  if not found then raise exception 'That product no longer exists.'; end if;

  v_new := case p_adjustment_type when 'increase' then v_prev + p_quantity when 'decrease' then v_prev - p_quantity else p_quantity end;
  if v_new < 0 then raise exception 'Stock cannot go below zero (current stock is %).', v_prev; end if;

  if p_item_type = 'new' then
    update product_variants set stock_quantity = v_new where id = p_item_id;
  else
    update pre_owned_products set
      stock_quantity = v_new,
      availability = case
        when v_new > 0 and v_avail = 'sold' then 'in_stock'
        when v_new = 0 and v_avail = 'in_stock' and p_reason = 'shop_sale' then 'sold'
        else availability end
    where id = p_item_id;
  end if;

  insert into stock_adjustments (item_type, variant_id, pre_owned_id, item_name, item_label, category, adjustment_type,
                                 previous_quantity, quantity_change, new_quantity, reason, reference_number, notes, performed_by, performed_by_email)
  values (p_item_type, case when p_item_type = 'new' then p_item_id end, case when p_item_type = 'pre_owned' then p_item_id end,
          v_name, nullif(v_label, ''), v_cat, p_adjustment_type, v_prev, v_new - v_prev, v_new, p_reason, v_ref, v_notes,
          auth.uid(), auth.jwt() ->> 'email')
  returning id into v_hist;

  return jsonb_build_object('history_id', v_hist, 'previous_quantity', v_prev, 'quantity_change', v_new - v_prev, 'new_quantity', v_new);
end $$;

revoke all on function public.adjust_stock(text, uuid, text, integer, text, text, text) from public, anon;
grant execute on function public.adjust_stock(text, uuid, text, integer, text, text, text) to authenticated;

-- ───────────────────────── backfill alerts from the REAL existing stock ─────────────────────────
-- Fires the triggers above for existing rows; it only creates alerts for products that really are low or out of stock.
update public.product_variants   set stock_quantity = stock_quantity;
update public.pre_owned_products set stock_quantity = stock_quantity;


-- ───────────────────────── physical shop sales (owner-only) ─────────────────────────
create table if not exists public.shop_sales (
  id uuid primary key default gen_random_uuid(),
  invoice_no text not null unique,
  item_type text not null check (item_type in ('new','pre_owned')),
  item_id uuid not null,
  product_name text not null,
  product_label text,
  category text,
  quantity integer not null check (quantity > 0),
  unit_price_lkr numeric(14,2) not null check (unit_price_lkr > 0),
  total_amount_lkr numeric(14,2) not null check (total_amount_lkr > 0),
  customer text check (customer is null or char_length(customer) <= 120),
  notes text check (notes is null or char_length(notes) <= 200),
  sold_at timestamptz not null default now(),
  recorded_by uuid,
  recorded_by_email text
);
create index if not exists shop_sales_sold_at_idx on public.shop_sales (sold_at desc);
create index if not exists shop_sales_item_idx on public.shop_sales (item_type, item_id);
alter table public.shop_sales enable row level security;
drop policy if exists shop_sales_owner_read on public.shop_sales;
create policy shop_sales_owner_read on public.shop_sales for select to authenticated using (public.stock_is_owner());
revoke all on public.shop_sales from anon, authenticated;
grant select on public.shop_sales to authenticated;

-- One transaction records the sale, creates stock history and deducts inventory.
create or replace function public.record_shop_sale(
  p_item_type text, p_item_id uuid, p_quantity integer, p_unit_price_lkr numeric,
  p_customer text default null, p_notes text default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_adjust jsonb; v_hist public.stock_adjustments%rowtype; v_sale public.shop_sales%rowtype;
  v_invoice text := 'SALE-' || to_char(now() at time zone 'Asia/Colombo','YYYYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,6));
begin
  if not public.stock_is_owner() then raise exception 'Only the store owner can record shop sales.' using errcode = '42501'; end if;
  if p_quantity is null or p_quantity < 1 then raise exception 'Quantity must be at least one.'; end if;
  if p_unit_price_lkr is null or p_unit_price_lkr <= 0 then raise exception 'Enter a valid selling price.'; end if;
  if char_length(coalesce(p_customer,'')) > 120 then raise exception 'Customer details are limited to 120 characters.'; end if;
  if char_length(coalesce(p_notes,'')) > 200 then raise exception 'Sale notes are limited to 200 characters.'; end if;

  v_adjust := public.adjust_stock(p_item_type, p_item_id, 'decrease', p_quantity, 'shop_sale', v_invoice, nullif(btrim(coalesce(p_notes,'')), ''));
  select * into v_hist from public.stock_adjustments where id = (v_adjust->>'history_id')::uuid;

  insert into public.shop_sales (invoice_no,item_type,item_id,product_name,product_label,category,quantity,unit_price_lkr,total_amount_lkr,customer,notes,recorded_by,recorded_by_email)
  values (v_invoice,p_item_type,p_item_id,v_hist.item_name,v_hist.item_label,v_hist.category,p_quantity,p_unit_price_lkr,
          round(p_quantity * p_unit_price_lkr,2),nullif(btrim(coalesce(p_customer,'')),''),nullif(btrim(coalesce(p_notes,'')),''),auth.uid(),auth.jwt()->>'email')
  returning * into v_sale;
  return to_jsonb(v_sale);
end $$;
revoke all on function public.record_shop_sale(text,uuid,integer,numeric,text,text) from public, anon;
grant execute on function public.record_shop_sale(text,uuid,integer,numeric,text,text) to authenticated;


-- Aggregate summary in the database instead of transferring every sale row.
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
  ) into v from public.shop_sales where sold_at >= p_from and sold_at < p_to;
  return v;
end $$;
revoke all on function public.shop_sales_summary(timestamptz,timestamptz) from public, anon;
grant execute on function public.shop_sales_summary(timestamptz,timestamptz) to authenticated;
