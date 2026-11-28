-- AFA STORE: Pre-Owned Phones admin.
-- Creates public.pre_owned_products if it does not exist yet (columns follow src/types/preOwned.ts) and adds the
-- admin-only columns the dashboard needs. Brand-new products live in public.products and are not touched.
-- Admin access expects the trusted JWT claim app_metadata.role = 'admin' (same as the products and poster migrations).

create table if not exists public.pre_owned_products (
  id text primary key default gen_random_uuid()::text,
  slug text not null unique,
  name text not null,
  storage text not null,
  color text not null,
  price_lkr numeric not null check (price_lkr >= 0),
  previous_price_lkr numeric,
  battery_health integer check (battery_health between 0 and 100),
  physical_condition text not null,
  warranty text,
  sim text,
  description text,
  images jsonb not null default '[]'::jsonb,
  device_checks jsonb,
  condition_report jsonb,
  specifications jsonb,
  box_contents jsonb,
  availability text not null default 'in_stock' check (availability in ('in_stock', 'reserved', 'sold')),
  release_year integer,
  created_at timestamptz not null default now()
);

alter table public.pre_owned_products
  add column if not exists stock_quantity integer not null default 1 check (stock_quantity >= 0),
  add column if not exists status text not null default 'draft',
  add column if not exists is_published boolean not null default false;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'pre_owned_products_status_check') then
    alter table public.pre_owned_products add constraint pre_owned_products_status_check check (status in ('published', 'draft', 'archived'));
  end if;
end $$;

alter table public.pre_owned_products enable row level security;

-- Customers only ever see published phones.
drop policy if exists "Public reads published pre-owned phones" on public.pre_owned_products;
create policy "Public reads published pre-owned phones" on public.pre_owned_products for select to anon, authenticated
  using (status = 'published');

drop policy if exists "Admins manage pre-owned phones" on public.pre_owned_products;
create policy "Admins manage pre-owned phones" on public.pre_owned_products for all to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

-- IMEI is owner-only, so it lives in its own table that customers cannot read.
create table if not exists public.pre_owned_private_details (
  phone_id text primary key references public.pre_owned_products(id) on delete cascade,
  imei text
);
alter table public.pre_owned_private_details enable row level security;
drop policy if exists "Admins manage pre-owned private details" on public.pre_owned_private_details;
create policy "Admins manage pre-owned private details" on public.pre_owned_private_details for all to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
