-- Admin PIN credentials and per-auth-session verification state.
-- PIN hashes are written only by the manage-admin-pin Edge Function.
create table if not exists public.admin_pin_credentials (
  user_id uuid primary key references auth.users(id) on delete cascade,
  pin_salt text not null,
  pin_hash text not null,
  failed_attempts integer not null default 0 check (failed_attempts >= 0),
  locked_until timestamptz,
  updated_at timestamptz not null default now()
);

create table if not exists public.admin_pin_verifications (
  user_id uuid not null references auth.users(id) on delete cascade,
  auth_session_id uuid not null,
  verified_until timestamptz not null,
  created_at timestamptz not null default now(),
  primary key (user_id, auth_session_id)
);

alter table public.admin_pin_credentials enable row level security;
alter table public.admin_pin_verifications enable row level security;

-- No direct browser access, including for admins. Edge Function uses service role
-- only after validating the caller's Supabase access token and admin role.
revoke all on public.admin_pin_credentials from anon, authenticated;
revoke all on public.admin_pin_verifications from anon, authenticated;

create index if not exists admin_pin_verifications_expiry_idx
  on public.admin_pin_verifications (verified_until);
