-- AFA STORE: one table for homepage banners / MacBook-screen posters.
--
-- Before this migration the project had THREE places for the same feature:
--   * public.homepage_promotional_posters  - read by the public MacBook carousel (migration 202611100001)
--   * public.laptop_posters                - written by the admin Laptop Display page (migration 202611170006)
--   * public.homepage_banners              - queried by the repository's listBanners(), never created by any migration
-- homepage_promotional_posters is kept as the single source: it already has the public/admin RLS policies, scheduling,
-- active/publish_status, Realtime and the storage policies for homepage-posters/. The admin page and listBanners()
-- now use it. Nothing is dropped; existing laptop_posters rows are copied across once.

-- 1. The admin form has a short description; the posters table did not.
alter table public.homepage_promotional_posters
  add column if not exists description text not null default '';

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'homepage_promotional_posters_description_len') then
    alter table public.homepage_promotional_posters
      add constraint homepage_promotional_posters_description_len check (char_length(description) <= 120);
  end if;
end $$;

-- 2. Copy any existing Laptop Display posters (only when that table exists; safe to re-run).
--    image_url keeps the storage path (e.g. laptop/1731850000-ab12.png): the app resolves paths and full URLs alike.
do $$ begin
  if to_regclass('public.laptop_posters') is not null then
    execute $q$
      insert into public.homepage_promotional_posters (title, description, image_url, display_order, active, publish_status)
      select lp.title, coalesce(lp.description, ''), lp.image_path, lp.display_order, true,
             case when lp.is_published then 'published' else 'draft' end
        from public.laptop_posters lp
       where not exists (select 1 from public.homepage_promotional_posters hp where hp.image_url = lp.image_path)
    $q$;
    comment on table public.laptop_posters is
      'DEPRECATED: superseded by public.homepage_promotional_posters (migration 202611200001). Kept so no record is lost.';
  end if;
end $$;

-- 3. Same 8-poster limit the admin page always enforced, now also in the database (created after the copy above).
create or replace function public.homepage_posters_limit() returns trigger language plpgsql as $$
begin
  if (select count(*) from public.homepage_promotional_posters) >= 8 then
    raise exception 'A maximum of 8 homepage posters is allowed';
  end if;
  return new;
end $$;
drop trigger if exists homepage_posters_limit on public.homepage_promotional_posters;
create trigger homepage_posters_limit before insert on public.homepage_promotional_posters
  for each row execute function public.homepage_posters_limit();

-- Make PostgREST pick up the change immediately.
notify pgrst, 'reload schema';
