# AFA Store – Happy Customers setup

## Apply the migration

Run `supabase/migrations/202611170002_happy_customer_posters.sql` in the Supabase SQL Editor after confirming the project is connected.

This creates `public.homepage_customer_posters` and the public `customer-posters` Storage bucket. The table and Storage write policies require the trusted Supabase JWT claim `app_metadata.role = 'admin'`. This matches the existing `AdminGate` and must be assigned only by a trusted administrator/server process. Do not expose a service-role key in the Vite frontend.

The bucket is public for image delivery, but upload, update and delete operations are restricted to authenticated admin users. Public database reads return published rows only. A database trigger enforces a maximum of 10 published posters, including concurrent publish attempts.

## Admin workflow

Open **Admin → Homepage Management** (`/admin/homepage`). Upload complete poster artwork (JPG, PNG, WebP or AVIF; up to 12 MB). New uploads are drafts. Preview, replace, reorder, publish/unpublish or delete posters from the poster library. Use **Preview orbit** to view the currently published posters in the homepage presentation.

The homepage reads only published records ordered by `display_order`. It listens for Supabase Realtime changes. If there are no published records, the section is omitted. If Supabase is not configured or the request fails, the page shows a neutral availability message rather than demo content.

## Files added

- `src/data/customerPosters.ts` – Supabase poster repository and Storage operations.
- `src/components/HappyCustomers.tsx` / `.css` – public animated orbit and mobile layout.
- `src/admin/pages/HomepageManagement.tsx` / `homepage-management.css` – owner-only management interface.
- `supabase/migrations/202611170002_happy_customer_posters.sql` – table, bucket, RLS, Storage policies and publish limit.

No sample customer content or poster files are included.
