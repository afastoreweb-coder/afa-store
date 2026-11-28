-- Store profile (General Information): ONE row, enforced by id = 1.
-- BEFORE RUNNING: (1) make sure no store settings table already exists in your project (if one does, reuse it and adjust
-- STORE_SETTINGS_TABLE / the column names in src/data/storeSettings.ts instead of running this); (2) this file uses
-- public.is_admin() as the admin check: replace it with the exact predicate your existing hero/laptop policies use.

-- public.is_admin() was referenced below but is not defined by any migration in this project. This block creates it
-- ONLY when it does not exist yet, using the same trusted JWT claim as every other policy (app_metadata.role = 'admin'),
-- so a custom is_admin() you already created in the dashboard is left untouched.
do $$ begin
  if not exists (
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'is_admin' and p.pronargs = 0
  ) then
    execute $f$
      create function public.is_admin() returns boolean
      language sql stable as $body$
        select coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false)
      $body$
    $f$;
  end if;
end $$;

create table if not exists public.store_settings (
  id              smallint primary key default 1 check (id = 1),
  store_name      text not null check (char_length(btrim(store_name)) between 1 and 80),
  business_email  text not null check (business_email ~* '^[^\s@]+@[^\s@]+\.[^\s@]{2,}$'),
  contact_phone   text not null check (char_length(btrim(contact_phone)) > 0),
  whatsapp_number text,
  store_address   text check (store_address is null or char_length(store_address) <= 300),
  logo_path       text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

alter table public.store_settings enable row level security;

-- Public storefront may read the store profile (it contains only business contact details).
drop policy if exists "store_settings public read" on public.store_settings;
create policy "store_settings public read" on public.store_settings
  for select to anon, authenticated using (true);

-- Only administrators may insert/update/delete.
drop policy if exists "store_settings admin write" on public.store_settings;
create policy "store_settings admin write" on public.store_settings
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create or replace function public.store_settings_touch() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
drop trigger if exists store_settings_touch on public.store_settings;
create trigger store_settings_touch before update on public.store_settings
  for each row execute function public.store_settings_touch();

-- STORAGE: the logo is stored in your EXISTING site-images bucket (HERO_BUCKET in src/data/heroPhoneImages.ts) under `branding/`.
-- If that bucket's admin write policies only cover other prefixes, add these (replace <HERO_BUCKET_ID> with the bucket id).
-- Public read is normally already enabled on that bucket so the logo can be shown on the storefront.
--
-- create policy "branding admin insert" on storage.objects for insert to authenticated
--   with check (bucket_id = '<HERO_BUCKET_ID>' and name like 'branding/%' and public.is_admin());
-- create policy "branding admin update" on storage.objects for update to authenticated
--   using (bucket_id = '<HERO_BUCKET_ID>' and name like 'branding/%' and public.is_admin());
-- create policy "branding admin delete" on storage.objects for delete to authenticated
--   using (bucket_id = '<HERO_BUCKET_ID>' and name like 'branding/%' and public.is_admin());
