-- AFA Store: dynamically managed MacBook-screen homepage posters.
-- Admin writes require a trusted JWT app_metadata.role = 'admin'.
-- Set that claim from a trusted server/admin process, never from the browser.

create table if not exists public.homepage_promotional_posters (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  image_url text not null,
  destination_url text,
  display_order integer not null default 0,
  active boolean not null default true,
  publish_status text not null default 'draft'
    check (publish_status in ('draft', 'published', 'archived')),
  starts_at timestamptz,
  ends_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint homepage_promotional_posters_schedule_check
    check (ends_at is null or starts_at is null or ends_at > starts_at)
);

create index if not exists homepage_promotional_posters_public_order_idx
  on public.homepage_promotional_posters (display_order, created_at)
  where active = true and publish_status = 'published';

create or replace function public.set_homepage_promotional_posters_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_homepage_promotional_posters_updated_at
  on public.homepage_promotional_posters;
create trigger set_homepage_promotional_posters_updated_at
before update on public.homepage_promotional_posters
for each row execute function public.set_homepage_promotional_posters_updated_at();

alter table public.homepage_promotional_posters enable row level security;

-- Public visitors can read only currently active and published posters.
drop policy if exists "Public can read live homepage posters"
  on public.homepage_promotional_posters;
create policy "Public can read live homepage posters"
on public.homepage_promotional_posters
for select
to anon, authenticated
using (
  active = true
  and publish_status = 'published'
  and (starts_at is null or starts_at <= now())
  and (ends_at is null or ends_at > now())
);

-- Administrators can manage every poster, including drafts and scheduled rows.
drop policy if exists "Admins manage homepage posters"
  on public.homepage_promotional_posters;
create policy "Admins manage homepage posters"
on public.homepage_promotional_posters
for all
to authenticated
using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

grant select on public.homepage_promotional_posters to anon, authenticated;
grant insert, update, delete on public.homepage_promotional_posters to authenticated;

-- Reuse the existing product image bucket (the current app default is product-images).
-- Files are stored under homepage-posters/. If VITE_SUPABASE_RENDER_BUCKET is set to
-- another bucket, replace 'product-images' below with that exact bucket ID before running.
-- The bucket must be public for getPublicUrl() poster URLs to work.
insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do nothing;

drop policy if exists "Public can view homepage poster files" on storage.objects;
create policy "Public can view homepage poster files"
on storage.objects for select
to anon, authenticated
using (bucket_id = 'product-images' and (storage.foldername(name))[1] = 'homepage-posters');

drop policy if exists "Admins upload homepage poster files" on storage.objects;
create policy "Admins upload homepage poster files"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'product-images'
  and (storage.foldername(name))[1] = 'homepage-posters'
  and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
);

drop policy if exists "Admins update homepage poster files" on storage.objects;
create policy "Admins update homepage poster files"
on storage.objects for update
to authenticated
using (
  bucket_id = 'product-images'
  and (storage.foldername(name))[1] = 'homepage-posters'
  and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
)
with check (
  bucket_id = 'product-images'
  and (storage.foldername(name))[1] = 'homepage-posters'
  and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
);

drop policy if exists "Admins delete homepage poster files" on storage.objects;
create policy "Admins delete homepage poster files"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'product-images'
  and (storage.foldername(name))[1] = 'homepage-posters'
  and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
);

-- Enable Supabase Realtime for near-immediate homepage refresh after publication.
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'homepage_promotional_posters'
  ) then
    alter publication supabase_realtime add table public.homepage_promotional_posters;
  end if;
exception when undefined_object then
  raise notice 'supabase_realtime publication is not available; the frontend will refresh periodically.';
end;
$$;
