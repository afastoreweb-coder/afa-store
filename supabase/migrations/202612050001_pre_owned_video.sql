-- Optional product video for Pre-Owned iPhones only (brand-new products are a different table and are not touched).
-- Stores the public URL of a file uploaded to the existing product-images bucket under pre-owned/<product id>/.
-- No RLS policy is changed: the existing policies already cover every column of pre_owned_products, and the public site
-- still only reads rows with status = 'published'.
alter table public.pre_owned_products
  add column if not exists video_url text;

-- If video uploads are rejected by Storage, the bucket's limits may be blocking them. Check Storage > product-images > Settings:
--   * "Allowed MIME types" must include video/mp4, video/webm, video/quicktime (or be empty)
--   * "Max file size" must be at least 50 MB (the free plan caps a single file at 50 MB)
-- The existing admin upload policy on storage.objects for this bucket applies to videos too; nothing is added here.
