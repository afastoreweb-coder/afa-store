-- AFA STORE: Happy Customers - customer name, review text and real rating.
-- Additive: existing posters, image paths, ordering and publication state are untouched. The new columns are NULLABLE
-- and stay empty for existing rows - no names, reviews or ratings are invented. created_at / updated_at already exist.

alter table public.homepage_customer_posters
  add column if not exists customer_name text,
  add column if not exists review_text text,
  add column if not exists rating smallint;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'homepage_customer_posters_name_len') then
    alter table public.homepage_customer_posters
      add constraint homepage_customer_posters_name_len
      check (customer_name is null or char_length(btrim(customer_name)) between 1 and 80);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'homepage_customer_posters_review_len') then
    alter table public.homepage_customer_posters
      add constraint homepage_customer_posters_review_len
      check (review_text is null or char_length(btrim(review_text)) between 1 and 600);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'homepage_customer_posters_rating_range') then
    alter table public.homepage_customer_posters
      add constraint homepage_customer_posters_rating_range
      check (rating is null or rating between 1 and 5);
  end if;
end $$;

-- RLS is unchanged: the public sees only published rows (the new columns are part of what an admin chooses to publish),
-- and only app_metadata.role = 'admin' can insert, update or delete.

notify pgrst, 'reload schema';
