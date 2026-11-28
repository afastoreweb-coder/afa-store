-- SUPERSEDED for the website: the homepage MacBook posters now live in public.homepage_promotional_posters (see 202611200001_unify_homepage_banners.sql).
-- This table is kept only so no existing record is lost; the migration below copies its rows across.
-- Laptop Display posters (homepage MacBook). Metadata lives here; images live in the EXISTING hero storage bucket
-- under the `laptop/` prefix (no new bucket).
--
-- BEFORE RUNNING: this file uses public.is_admin() as the admin check. Replace it with the exact predicate used by the
-- RLS policies of your existing hero_phones migration if it differs.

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

create table if not exists public.laptop_posters (
  id            uuid primary key default gen_random_uuid(),
  title         text not null check (char_length(title) between 1 and 60),
  description   text not null default '' check (char_length(description) <= 120),
  image_path    text not null,
  is_published  boolean not null default false,
  display_order integer not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index if not exists laptop_posters_order_idx on public.laptop_posters (is_published, display_order);

alter table public.laptop_posters enable row level security;

-- Public (website visitors): published posters only.
drop policy if exists "laptop_posters public read published" on public.laptop_posters;
create policy "laptop_posters public read published" on public.laptop_posters
  for select to anon, authenticated using (is_published = true);

-- Admins: full access (also lets admins see drafts).
drop policy if exists "laptop_posters admin all" on public.laptop_posters;
create policy "laptop_posters admin all" on public.laptop_posters
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Maximum of 8 posters, enforced in the database as well as in the UI.
create or replace function public.laptop_posters_limit() returns trigger language plpgsql as $$
begin
  if (select count(*) from public.laptop_posters) >= 8 then
    raise exception 'A maximum of 8 laptop posters is allowed';
  end if;
  return new;
end $$;
drop trigger if exists laptop_posters_limit on public.laptop_posters;
create trigger laptop_posters_limit before insert on public.laptop_posters
  for each row execute function public.laptop_posters_limit();

create or replace function public.laptop_posters_touch() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
drop trigger if exists laptop_posters_touch on public.laptop_posters;
create trigger laptop_posters_touch before update on public.laptop_posters
  for each row execute function public.laptop_posters_touch();

-- STORAGE: if the existing bucket policies only cover the `hero/` prefix, add the equivalent for `laptop/`.
-- Replace <HERO_BUCKET_ID> with your existing bucket id (the value of HERO_BUCKET in src/data/heroPhoneImages.ts).
-- Public read is usually already enabled on that bucket; the three policies below are the admin write side.
--
-- create policy "laptop posters admin insert" on storage.objects for insert to authenticated
--   with check (bucket_id = '<HERO_BUCKET_ID>' and name like 'laptop/%' and public.is_admin());
-- create policy "laptop posters admin update" on storage.objects for update to authenticated
--   using (bucket_id = '<HERO_BUCKET_ID>' and name like 'laptop/%' and public.is_admin());
-- create policy "laptop posters admin delete" on storage.objects for delete to authenticated
--   using (bucket_id = '<HERO_BUCKET_ID>' and name like 'laptop/%' and public.is_admin());
