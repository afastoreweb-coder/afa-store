-- Hero Section management: five fixed phone image slots for the homepage hero.
-- Images live in the EXISTING storage bucket (product-images) under the `hero/` prefix; this table only stores paths.
-- Admin check = the same trusted JWT claim used by the other admin policies: app_metadata.role = 'admin'.
-- Safe to re-run.

create table if not exists public.hero_phones (
  id           uuid primary key default gen_random_uuid(),
  position_key text not null unique
               check (position_key in ('center','left_1','left_2','right_1','right_2')),
  image_path   text,                       -- storage path inside the bucket, e.g. hero/center/1731850000-ab12.png ; NULL = "Missing"
  updated_at   timestamptz not null default now()
);

-- Exactly five rows, one per position. Seeded here (runs as table owner); nobody can add or delete rows afterwards.
insert into public.hero_phones (position_key)
select k from (values ('center'),('left_1'),('left_2'),('right_1'),('right_2')) v(k)
where not exists (select 1 from public.hero_phones h where h.position_key = v.k);

-- Only image_path may change; position_key is immutable; updated_at is maintained server-side.
create or replace function public.hero_phones_guard() returns trigger language plpgsql as $$
begin
  if tg_op = 'UPDATE' then
    if new.position_key is distinct from old.position_key or new.id is distinct from old.id then
      raise exception 'hero_phones: position_key and id cannot be changed';
    end if;
    new.updated_at := now();
    return new;
  end if;
  raise exception 'hero_phones: the five hero positions are fixed and cannot be added or removed';
end $$;

drop trigger if exists hero_phones_guard_upd on public.hero_phones;
create trigger hero_phones_guard_upd before update on public.hero_phones
  for each row execute function public.hero_phones_guard();
drop trigger if exists hero_phones_guard_ins_del on public.hero_phones;
create trigger hero_phones_guard_ins_del before insert or delete on public.hero_phones
  for each row execute function public.hero_phones_guard();
-- The seed insert uses "where not exists" so that on a re-run no row is proposed and the insert guard never fires.

alter table public.hero_phones enable row level security;

drop policy if exists "hero_phones public read" on public.hero_phones;
create policy "hero_phones public read" on public.hero_phones
  for select to anon, authenticated using (true);

drop policy if exists "hero_phones admin update" on public.hero_phones;
create policy "hero_phones admin update" on public.hero_phones
  for update to authenticated
  using      ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

-- No insert / delete policies exist, and the privileges are removed too (defence in depth).
revoke insert, delete, truncate on public.hero_phones from anon, authenticated;
revoke update on public.hero_phones from anon;
grant select on public.hero_phones to anon, authenticated;
grant update (image_path) on public.hero_phones to authenticated;

-- Storage: reuse the existing public `product-images` bucket. Public read of hero files, admin-only writes under hero/.
-- (If the bucket's existing policies already cover this, these extra policies are harmless.)
drop policy if exists "hero images public read" on storage.objects;
create policy "hero images public read" on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'product-images' and (storage.foldername(name))[1] = 'hero');

drop policy if exists "hero images admin insert" on storage.objects;
create policy "hero images admin insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'product-images' and (storage.foldername(name))[1] = 'hero'
              and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "hero images admin delete" on storage.objects;
create policy "hero images admin delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'product-images' and (storage.foldername(name))[1] = 'hero'
         and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
