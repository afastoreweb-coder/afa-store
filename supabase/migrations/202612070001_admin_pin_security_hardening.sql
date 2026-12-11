
-- AFA Store: Admin PIN security hardening
-- Requires Supabase auth.users and public.security_activity_logs.

begin;

-- 1. PIN credentials
create table if not exists public.admin_pin_credentials (
  user_id uuid primary key references auth.users(id) on delete cascade,
  pin_salt text not null,
  pin_hash text not null,
  failed_attempts integer not null default 0
    check (failed_attempts >= 0),
  locked_until timestamptz,
  updated_at timestamptz not null default now()
);

-- 2. PIN verification per authentication session
create table if not exists public.admin_pin_verifications (
  user_id uuid not null references auth.users(id) on delete cascade,
  auth_session_id uuid not null,
  verified_until timestamptz not null,
  created_at timestamptz not null default now(),
  primary key (user_id, auth_session_id)
);

create index if not exists admin_pin_verifications_expiry_idx
  on public.admin_pin_verifications (verified_until);

-- 3. No direct browser access
alter table public.admin_pin_credentials enable row level security;
alter table public.admin_pin_verifications enable row level security;

revoke all on public.admin_pin_credentials from anon, authenticated;
revoke all on public.admin_pin_verifications from anon, authenticated;

-- 4. Preserve existing activity types and add new security events.
alter table public.security_activity_logs
  drop constraint if exists security_activity_logs_activity_type_check;

alter table public.security_activity_logs
  add constraint security_activity_logs_activity_type_check
  check (activity_type in (
    'profile_updated',
    'password_changed',
    'mfa_enabled',
    'mfa_disabled',
    'sessions_revoked',
    'pin_changed',
    'pin_reset',
    'pin_setup',
    'admin_invited',
    'admin_activated',
    'admin_deactivated'
  ));


CREATE OR REPLACE FUNCTION public.admin_pin_record_failure(
  p_user_id uuid
)
RETURNS TABLE (
  failed_attempts integer,
  locked_until timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  RETURN QUERY
  UPDATE public.admin_pin_credentials AS c
  SET
    failed_attempts = CASE
      WHEN c.locked_until IS NOT NULL
       AND c.locked_until <= now()
        THEN 1
      WHEN c.locked_until > now()
        THEN c.failed_attempts
      ELSE c.failed_attempts + 1
    END,
    locked_until = CASE
      WHEN c.locked_until > now()
        THEN c.locked_until
      WHEN c.locked_until IS NOT NULL
       AND c.locked_until <= now()
        THEN NULL
      WHEN c.failed_attempts + 1 >= 5
        THEN now() + interval '15 minutes'
      ELSE NULL
    END,
    updated_at = now()
  WHERE c.user_id = p_user_id
  RETURNING c.failed_attempts, c.locked_until;
END;
$$;


-- 6. Atomic successful PIN verification reset.
create or replace function public.admin_pin_clear_failures(
  p_user_id uuid
)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.admin_pin_credentials
  set failed_attempts = 0,
      locked_until = null,
      updated_at = now()
  where user_id = p_user_id;
$$;

-- 7. Atomic PIN update, audit logging and session verification.
create or replace function public.admin_pin_commit(
  p_user_id uuid,
  p_pin_salt text,
  p_pin_hash text,
  p_action text,
  p_session_id uuid,
  p_verified_until timestamptz
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_action = 'setup' then
    insert into public.admin_pin_credentials (
      user_id, pin_salt, pin_hash, failed_attempts, locked_until, updated_at
    )
    values (
      p_user_id, p_pin_salt, p_pin_hash, 0, null, now()
    );

  elsif p_action in ('change', 'reset') then
    update public.admin_pin_credentials
    set pin_salt = p_pin_salt,
        pin_hash = p_pin_hash,
        failed_attempts = 0,
        locked_until = null,
        updated_at = now()
    where user_id = p_user_id;

    if not found then
      raise exception 'PIN credentials not found.';
    end if;

    insert into public.security_activity_logs (
      actor_user_id, activity_type, description
    )
    values (
      p_user_id,
      case when p_action = 'change' then 'pin_changed' else 'pin_reset' end,
      case
        when p_action = 'change' then 'Admin dashboard PIN changed.'
        else 'Admin dashboard PIN reset after account password re-verification.'
      end
    );

    if p_action = 'reset' then
      delete from public.admin_pin_verifications
      where user_id = p_user_id;
    end if;

  else
    raise exception 'Unsupported PIN operation.';
  end if;

  insert into public.admin_pin_verifications (
    user_id, auth_session_id, verified_until
  )
  values (
    p_user_id, p_session_id, p_verified_until
  )
  on conflict (user_id, auth_session_id)
  do update set verified_until = excluded.verified_until;
end;
$$;

-- 8. Restrict execution to the server-side service role.
revoke all on function public.admin_pin_record_failure(uuid)
  from public, anon, authenticated;

revoke all on function public.admin_pin_clear_failures(uuid)
  from public, anon, authenticated;

revoke all on function public.admin_pin_commit(uuid, text, text, text, uuid, timestamptz)
  from public, anon, authenticated;

grant execute on function public.admin_pin_record_failure(uuid)
  to service_role;

grant execute on function public.admin_pin_clear_failures(uuid)
  to service_role;

grant execute on function public.admin_pin_commit(uuid, text, text, text, uuid, timestamptz)
  to service_role;

commit;
