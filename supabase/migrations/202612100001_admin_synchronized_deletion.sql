-- AFA Store synchronized content deletion.
-- Review and test on a non-production project before applying to production.
-- Does not modify existing RLS policies, auth, PIN functions, sales, or stock history.

create table if not exists public.storage_cleanup_queue (
  id bigint generated always as identity primary key,
  bucket text not null,
  path text not null,
  source text not null,
  record_id text,
  attempts integer not null default 0 check (attempts >= 0),
  last_error text,
  created_at timestamptz not null default now(),
  next_attempt_at timestamptz not null default now(),
  locked_until timestamptz,
  worker_id text,
  constraint storage_cleanup_queue_bucket_path_key unique (bucket, path)
);

-- Make this migration safe to re-run if the queue table was created by an earlier draft.
alter table public.storage_cleanup_queue
  add column if not exists next_attempt_at timestamptz not null default now(),
  add column if not exists locked_until timestamptz,
  add column if not exists worker_id text;
alter table public.storage_cleanup_queue enable row level security;
revoke all on table public.storage_cleanup_queue from public, anon, authenticated;
grant select, insert, update, delete on table public.storage_cleanup_queue to service_role;

do $$
declare seq_name text;
begin
  seq_name := pg_catalog.pg_get_serial_sequence('public.storage_cleanup_queue', 'id');
  if seq_name is not null then
    execute pg_catalog.format('grant usage, select on sequence %s to service_role', seq_name);
  end if;
end $$;

-- This function is callable only by the Edge Function's service-role client.
create or replace function public.afa_admin_delete_content(
  p_kind text,
  p_id text,
  p_files jsonb default '[]'::jsonb
) returns jsonb
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare
  v_deleted integer := 0;
  v_queued integer := 0;
  v_id uuid;
begin
  if p_id is null or pg_catalog.length(p_id) = 0 or pg_catalog.length(p_id) > 64 then
    raise exception 'Invalid content id' using errcode = '22023';
  end if;
  if p_files is null or pg_catalog.jsonb_typeof(p_files) <> 'array' then
    raise exception 'p_files must be a JSON array' using errcode = '22023';
  end if;
  if pg_catalog.jsonb_array_length(p_files) > 250 then
    raise exception 'Too many media references' using errcode = '22023';
  end if;

  -- SQL-side validation is a second boundary; Edge Function also enforces folder allowlists.
  if exists (
    select 1
    from pg_catalog.jsonb_to_recordset(p_files) as f(bucket text, path text)
    where f.bucket is null or f.bucket not in ('product-images', 'pre-owned-videos', 'customer-posters')
       or f.path is null or f.path = '' or pg_catalog.length(f.path) > 300
       or f.path like '/%' or f.path like '%..%' or f.path like '%\%' escape '\'
       or f.path ~ '[[:cntrl:]]'
  ) then
    raise exception 'Invalid storage reference in deletion request' using errcode = '22023';
  end if;

  if p_kind = 'product' then
    begin v_id := p_id::uuid;
    exception when invalid_text_representation then
      raise exception 'Invalid product id' using errcode = '22023';
    end;

    -- New-product sales use product_variants.id as shop_sales.item_id.
    if exists (
      select 1 from public.shop_sales s
      join public.product_variants pv on s.item_id = pv.id::text
      where pv.product_id = v_id and s.item_type = 'new'
    ) then
      raise exception 'Product is referenced by sales history; archive or hide it instead.' using errcode = '23503';
    end if;
    if exists (
      select 1 from public.stock_alerts a
      join public.product_variants pv on a.item_id = pv.id::text
      where pv.product_id = v_id and a.item_type = 'new' and a.status = 'active'
    ) then
      raise exception 'Product has active stock alerts; resolve them before deletion.' using errcode = '23503';
    end if;

    -- Child rows that have ON DELETE CASCADE are intentionally left to their declared FKs.
    delete from public.product_variants where product_id = v_id;
    delete from public.products where id = v_id;
    get diagnostics v_deleted = row_count;

  elsif p_kind = 'pre_owned' then
    if exists (
      select 1 from public.shop_sales s
      where s.item_type = 'pre_owned' and s.item_id = p_id
    ) then
      raise exception 'Pre-owned phone is referenced by sales history; archive or hide it instead.' using errcode = '23503';
    end if;
    if exists (
      select 1 from public.stock_alerts a
      where a.item_type = 'pre_owned' and a.item_id = p_id and a.status = 'active'
    ) then
      raise exception 'Pre-owned phone has active stock alerts; resolve them before deletion.' using errcode = '23503';
    end if;
    delete from public.pre_owned_products where id = p_id;
    get diagnostics v_deleted = row_count;

  elsif p_kind = 'customer_poster' then
    delete from public.homepage_customer_posters where id::text = p_id;
    get diagnostics v_deleted = row_count;

  elsif p_kind = 'banner' then
    delete from public.homepage_promotional_posters where id::text = p_id;
    get diagnostics v_deleted = row_count;
  else
    raise exception 'Unknown content kind' using errcode = '22023';
  end if;

  if v_deleted = 0 then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  insert into public.storage_cleanup_queue (bucket, path, source, record_id)
  select distinct f.bucket, f.path, p_kind, p_id
  from pg_catalog.jsonb_to_recordset(coalesce(p_files, '[]'::jsonb)) as f(bucket text, path text)
  where f.bucket in ('product-images', 'pre-owned-videos', 'customer-posters')
    and f.path is not null and f.path <> ''
  on conflict (bucket, path) do nothing;
  get diagnostics v_queued = row_count;

  return pg_catalog.jsonb_build_object('deleted', v_deleted, 'queued', v_queued);
end;
$function$;

revoke all on function public.afa_admin_delete_content(text, text, jsonb) from public, anon, authenticated;
grant execute on function public.afa_admin_delete_content(text, text, jsonb) to service_role;

-- Atomic queue claiming prevents two workers from removing the same object concurrently.
create or replace function public.afa_claim_storage_cleanup_jobs(p_limit integer default 100, p_worker_id text default null)
returns table(id bigint, bucket text, path text, attempts integer)
language plpgsql
security definer
set search_path = pg_catalog
as $function$
begin
  if p_limit is null or p_limit < 1 or p_limit > 500 then
    raise exception 'p_limit must be between 1 and 500' using errcode = '22023';
  end if;
  return query
  with candidates as (
    select q.id
    from public.storage_cleanup_queue q
    where q.next_attempt_at <= pg_catalog.now()
      and (q.locked_until is null or q.locked_until < pg_catalog.now())
    order by q.id
    for update skip locked
    limit p_limit
  ), claimed as (
    update public.storage_cleanup_queue q
    set locked_until = pg_catalog.now() + interval '5 minutes',
        worker_id = coalesce(p_worker_id, 'edge-worker')
    from candidates c
    where q.id = c.id
    returning q.id, q.bucket, q.path, q.attempts
  )
  select claimed.id, claimed.bucket, claimed.path, claimed.attempts from claimed;
end;
$function$;
revoke all on function public.afa_claim_storage_cleanup_jobs(integer, text) from public, anon, authenticated;
grant execute on function public.afa_claim_storage_cleanup_jobs(integer, text) to service_role;

-- Queue rows are only removed after successful Storage API removal (or an already-missing object).
-- Failed jobs use exponential backoff in the Edge Function and are eligible for the next scheduled run.
