-- Allow audited administrator PIN recovery events.
alter table public.security_activity_logs
  drop constraint if exists security_activity_logs_activity_type_check;
alter table public.security_activity_logs
  add constraint security_activity_logs_activity_type_check
  check (activity_type in (
    'profile_updated', 'password_changed', 'mfa_enabled', 'mfa_disabled',
    'sessions_revoked', 'pin_changed', 'pin_reset'
  ));
