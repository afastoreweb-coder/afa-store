-- Run in the Supabase SQL editor of the project the website is connected to.
-- A migration FILE in the repository does not prove it was applied to this database; these queries show what is really there.

-- 1. Do the tables exist? (all three must be listed; `notification_deliveries` appears after migration 202611200003)
select table_name from information_schema.tables
 where table_schema = 'public'
   and table_name in ('notifications','notification_preferences','notification_channels','notification_deliveries','contact_messages')
 order by table_name;

-- 2. Are the columns the frontend queries present?
select table_name, column_name from information_schema.columns
 where table_schema = 'public' and table_name in ('notification_preferences','notification_channels')
 order by table_name, ordinal_position;

-- 3. RLS enabled and policies present?
select tablename, rowsecurity from pg_tables where schemaname = 'public' and tablename like 'notification%';
select tablename, policyname, cmd from pg_policies where schemaname = 'public' and tablename like 'notification%' order by 1, 2;

-- 4. Which migrations does the project think it has applied? (only when migrations are run with the Supabase CLI)
select version, name from supabase_migrations.schema_migrations order by version;

-- 5. If the tables exist but the API still answers "Could not find the table ... in the schema cache", reload PostgREST:
notify pgrst, 'reload schema';
-- Also confirm VITE_SUPABASE_URL in the website's environment is the SAME project as the one you are looking at here.

-- 6. Is the admin claim set on your account? (the policies require app_metadata.role = 'admin')
select email, raw_app_meta_data ->> 'role' as role from auth.users order by created_at;
