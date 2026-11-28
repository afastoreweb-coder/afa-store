-- AFA STORE: Admin Products Management.
-- Additive only: reuses products / product_variants / product_specs and adds the columns the admin page needs.
-- Nothing is dropped or renamed, and the storefront keeps reading products.is_published as before
-- (the admin page keeps it equal to: status = 'published' AND is_visible).
-- Admin access expects the trusted JWT claim app_metadata.role = 'admin' (same convention as the poster migration).
-- Set that claim only from the Supabase dashboard or a trusted server, never from the browser.

-- 1. Public product fields -------------------------------------------------------------------------------
alter table public.products
  add column if not exists brand_name text,
  add column if not exists model_number text,
  add column if not exists condition text not null default 'brand_new',
  add column if not exists short_description text,
  add column if not exists original_price_lkr numeric,
  add column if not exists status text not null default 'draft',
  add column if not exists is_visible boolean not null default true,
  add column if not exists images jsonb not null default '[]'::jsonb;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'products_status_check') then
    alter table public.products add constraint products_status_check check (status in ('published', 'draft', 'archived'));
  end if;
end $$;

-- Existing rows: keep what customers see today.
update public.products set status = 'published' where is_published = true and status = 'draft';

-- 2. Variants: configuration label, colour, SKU and stock ---------------------------------------------------
alter table public.product_variants
  add column if not exists variant_label text,
  add column if not exists colour_name text,
  add column if not exists sku text,
  add column if not exists stock_quantity integer not null default 0 check (stock_quantity >= 0);

-- 3. Owner-only fields (never readable by customers) ------------------------------------------------------
create table if not exists public.product_private_details (
  product_id uuid primary key references public.products(id) on delete cascade,
  purchase_cost_lkr numeric,
  purchase_details text,
  supplier_information text,
  admin_description text,
  private_admin_notes text,
  updated_at timestamptz not null default now()
);
alter table public.product_private_details enable row level security;

drop policy if exists "Admins manage private product details" on public.product_private_details;
create policy "Admins manage private product details"
  on public.product_private_details for all to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

-- 4. Admin write (and read-all, so drafts and archived items show) on the catalogue tables ----------------
-- These are added next to your existing public-read policies; permissive policies are OR-ed together.
do $$
declare t text;
begin
  foreach t in array array['products', 'product_variants', 'product_colors', 'product_specs'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "Admins manage %s" on public.%I', t, t);
    execute format(
      'create policy "Admins manage %s" on public.%I for all to authenticated
         using ((auth.jwt() -> ''app_metadata'' ->> ''role'') = ''admin'')
         with check ((auth.jwt() -> ''app_metadata'' ->> ''role'') = ''admin'')', t, t);
  end loop;
end $$;

-- 5. Product image uploads (existing 'product-images' bucket) -----------------------------------------------
drop policy if exists "Admins upload product images" on storage.objects;
create policy "Admins upload product images" on storage.objects for insert to authenticated
  with check (bucket_id = 'product-images' and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Admins update product images" on storage.objects;
create policy "Admins update product images" on storage.objects for update to authenticated
  using (bucket_id = 'product-images' and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Admins delete product images" on storage.objects;
create policy "Admins delete product images" on storage.objects for delete to authenticated
  using (bucket_id = 'product-images' and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
