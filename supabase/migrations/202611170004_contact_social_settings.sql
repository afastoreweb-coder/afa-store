-- Contacts & Social Media settings. These are extra columns on the EXISTING single-row public.store_settings table
-- (created by 202611170003_store_settings.sql), so there is still exactly one store profile (id = 1).
-- No policies are changed: the existing "public read" and "admin write" policies on store_settings already apply to the new
-- columns (public may read what the storefront displays; only administrators may modify). Nothing is dropped or weakened.
-- Run 202611170003 first. If your store settings table has a different name, adjust it here and in src/data/storeSettings.ts.

alter table public.store_settings
  add column if not exists alt_phone            text,
  add column if not exists whatsapp_enabled     boolean not null default true,
  add column if not exists whatsapp_message     text    not null default '' check (char_length(whatsapp_message) <= 200),
  add column if not exists facebook_url         text    check (facebook_url  is null or facebook_url  ~* '^https?://'),
  add column if not exists facebook_enabled     boolean not null default false,
  add column if not exists instagram_url        text    check (instagram_url is null or instagram_url ~* '^https?://'),
  add column if not exists instagram_enabled    boolean not null default false,
  add column if not exists tiktok_url           text    check (tiktok_url    is null or tiktok_url    ~* '^https?://'),
  add column if not exists tiktok_enabled       boolean not null default false,
  add column if not exists youtube_url          text    check (youtube_url   is null or youtube_url   ~* '^https?://'),
  add column if not exists youtube_enabled      boolean not null default false,
  add column if not exists google_maps_url      text    check (google_maps_url is null or google_maps_url ~* '^https?://'),
  add column if not exists show_contact_info    boolean not null default true,
  add column if not exists show_social_icons    boolean not null default true,
  add column if not exists show_store_location  boolean not null default true;
