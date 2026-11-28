# AFA Store – MacBook homepage poster setup

The homepage now uses `MacBookShowcase` in place of the old `PromotionBanner`. The five-phone hero and the TrustStrip/newsletter/footer remain in their existing positions. The old PromotionBanner files and `homepage_banners` data are intentionally left in the project; they are simply no longer rendered on Home.

## 1. Apply the Supabase migration

Run `supabase/migrations/202611100001_homepage_promotional_posters.sql` in the Supabase SQL Editor.

The migration creates `homepage_promotional_posters`, enables RLS, and adds public-read/admin-write policies. Admin write access expects the authenticated user's trusted JWT claim `app_metadata.role` to equal `admin`. Set that claim only through a trusted server-side process or Supabase dashboard; never let a normal browser client edit its own app metadata. The existing project does not contain a confirmed admin-role table/function, so this migration deliberately does not invent one.

The migration reuses the project's current default image bucket, `product-images`, and the `homepage-posters/` folder. If `VITE_SUPABASE_RENDER_BUCKET` is configured to a different bucket, replace `product-images` in the migration's storage policies with that bucket ID before running it. The bucket needs public file access because the site stores and displays public image URLs, consistent with the current catalogue repository's `getPublicUrl()` approach.

## 2. Add a poster manually in Supabase for now

1. Open **Storage → product-images** and create/open the `homepage-posters` folder.
2. Upload a landscape poster image. Recommended image ratio: approximately 2.18:1 (wide landscape) to fill the MacBook display without cropping; 16:9 images are also supported with black letterboxing. Use an optimized JPG, PNG, or WebP.
3. Copy the file's public URL.
4. Open **Table Editor → homepage_promotional_posters → Insert row** and enter:
   - `title`: a short internal poster title
   - `image_url`: the public URL copied from Storage
   - `destination_url`: an internal path such as `/mac` or a full `https://...` URL (optional)
   - `display_order`: `1`, `2`, `3`, etc. (lower numbers appear first)
   - `active`: `true`
   - `publish_status`: `published`
   - `starts_at` / `ends_at`: optional timestamps; leave blank for no schedule
5. Save. The homepage listens for Supabase Realtime changes and also refreshes periodically as a fallback. No React code change is needed for a new poster.

To hide a poster, set `active` to false or `publish_status` to `draft`.

## 3. Component structure

- `src/components/MacBookShowcase.tsx` + `.css`: laptop frame and screen placement.
- `src/components/MacBookPosterCarousel.tsx` + `.css`: public poster retrieval, autoplay, arrows, dots, drag/swipe and destination navigation.
- `public/macbook-showcase.png`: cropped laptop reference artwork. The poster layer remains separate from the artwork.

There is no admin dashboard UI in this update, as requested. Poster records and files can be managed directly in Supabase until the admin dashboard is ready.
