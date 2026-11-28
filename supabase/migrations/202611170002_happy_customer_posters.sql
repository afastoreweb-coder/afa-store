-- Complete customer poster artwork for the homepage orbit.
create table if not exists public.homepage_customer_posters (
  id uuid primary key default gen_random_uuid(),
  image_path text not null unique,
  display_order integer not null default 0,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists homepage_customer_posters_public_order_idx
  on public.homepage_customer_posters(display_order, created_at)
  where is_published = true;

create or replace function public.set_homepage_customer_posters_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end;
$$;
drop trigger if exists set_homepage_customer_posters_updated_at on public.homepage_customer_posters;
create trigger set_homepage_customer_posters_updated_at
before update on public.homepage_customer_posters
for each row execute function public.set_homepage_customer_posters_updated_at();

-- Serialize publication changes and enforce the 10-poster public limit at DB level.
create or replace function public.enforce_customer_poster_publish_limit()
returns trigger language plpgsql as $$
begin
  if new.is_published then
    perform pg_advisory_xact_lock(hashtext('homepage_customer_posters_publish_limit'));
    if (select count(*) from public.homepage_customer_posters
        where is_published = true and id <> new.id) >= 10 then
      raise exception 'A maximum of 10 customer posters may be published';
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists enforce_customer_poster_publish_limit on public.homepage_customer_posters;
create trigger enforce_customer_poster_publish_limit
before insert or update of is_published on public.homepage_customer_posters
for each row execute function public.enforce_customer_poster_publish_limit();

alter table public.homepage_customer_posters enable row level security;
drop policy if exists "Public can read published customer posters" on public.homepage_customer_posters;
create policy "Public can read published customer posters"
on public.homepage_customer_posters for select to anon, authenticated
using (is_published = true);
drop policy if exists "Admins manage customer posters" on public.homepage_customer_posters;
create policy "Admins manage customer posters"
on public.homepage_customer_posters for all to authenticated
using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
grant select on public.homepage_customer_posters to anon, authenticated;
grant insert, update, delete on public.homepage_customer_posters to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('customer-posters', 'customer-posters', true, 12582912,
  array['image/jpeg','image/png','image/webp','image/avif'])
on conflict (id) do update set public = true, file_size_limit = 12582912,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public can view customer poster files" on storage.objects;
create policy "Public can view customer poster files"
on storage.objects for select to anon, authenticated
using (bucket_id = 'customer-posters');
drop policy if exists "Admins upload customer poster files" on storage.objects;
create policy "Admins upload customer poster files"
on storage.objects for insert to authenticated
with check (bucket_id = 'customer-posters' and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
drop policy if exists "Admins update customer poster files" on storage.objects;
create policy "Admins update customer poster files"
on storage.objects for update to authenticated
using (bucket_id = 'customer-posters' and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
with check (bucket_id = 'customer-posters' and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
drop policy if exists "Admins delete customer poster files" on storage.objects;
create policy "Admins delete customer poster files"
on storage.objects for delete to authenticated
using (bucket_id = 'customer-posters' and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime'
    and schemaname = 'public' and tablename = 'homepage_customer_posters') then
    alter publication supabase_realtime add table public.homepage_customer_posters;
  end if;
exception when undefined_object then
  raise notice 'supabase_realtime publication unavailable; client refresh is still supported.';
end;
$$;
