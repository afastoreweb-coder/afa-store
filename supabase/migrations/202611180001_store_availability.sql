-- AFA Store: availability, temporary closure and weekly business hours.
-- Extends the existing single store_settings row. Existing RLS policies remain in force.
alter table public.store_settings
  add column if not exists store_open boolean not null default true,
  add column if not exists open_time text not null default '10:30',
  add column if not exists close_time text not null default '21:30',
  add column if not exists temporary_closed_until timestamptz,
  add column if not exists business_hours jsonb not null default '{"Monday":{"enabled":true,"open":"10:30","close":"21:30"},"Tuesday":{"enabled":true,"open":"10:30","close":"21:30"},"Wednesday":{"enabled":true,"open":"10:30","close":"21:30"},"Thursday":{"enabled":true,"open":"10:30","close":"21:30"},"Friday":{"enabled":true,"open":"10:30","close":"21:30"},"Saturday":{"enabled":true,"open":"10:30","close":"21:30"},"Sunday":{"enabled":false,"open":"10:30","close":"21:30"}}'::jsonb,
  add column if not exists show_business_hours boolean not null default true;
