-- AFA Store Security & Account support.
-- Uses the same trusted Supabase JWT claim as the existing admin migrations:
-- auth.jwt()->'app_metadata'->>'role' = 'admin'. Never set this claim from the browser.

create table if not exists public.security_activity_logs (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid not null references auth.users(id) on delete restrict,
  activity_type text not null check (activity_type in (
    'profile_updated', 'password_changed', 'mfa_enabled', 'mfa_disabled', 'sessions_revoked'
  )),
  description text not null,
  created_at timestamptz not null default now()
);

create index if not exists security_activity_logs_created_at_idx
  on public.security_activity_logs (created_at desc);
create index if not exists security_activity_logs_actor_idx
  on public.security_activity_logs (actor_user_id, created_at desc);

alter table public.security_activity_logs enable row level security;
grant select, insert on public.security_activity_logs to authenticated;

-- Admin users may read the audit trail. No UPDATE or DELETE policy is intentionally provided.
drop policy if exists "security logs admin read" on public.security_activity_logs;
create policy "security logs admin read"
  on public.security_activity_logs for select to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "security logs admin insert own event" on public.security_activity_logs;
create policy "security logs admin insert own event"
  on public.security_activity_logs for insert to authenticated
  with check (
    actor_user_id = auth.uid()
    and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  );

-- Private bucket for account profile photos. Files are scoped to the authenticated user's UID.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('admin-avatars', 'admin-avatars', false, 2097152, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = false, file_size_limit = 2097152,
  allowed_mime_types = array['image/jpeg','image/png','image/webp'];

drop policy if exists "admin avatar owner read" on storage.objects;
create policy "admin avatar owner read" on storage.objects
  for select to authenticated
  using (bucket_id = 'admin-avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "admin avatar owner insert" on storage.objects;
create policy "admin avatar owner insert" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'admin-avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
    and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  );

drop policy if exists "admin avatar owner update" on storage.objects;
create policy "admin avatar owner update" on storage.objects
  for update to authenticated
  using (bucket_id = 'admin-avatars' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'admin-avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "admin avatar owner delete" on storage.objects;
create policy "admin avatar owner delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'admin-avatars' and (storage.foldername(name))[1] = auth.uid()::text);
