# AFA Store – fixes report

Only the files listed here changed. Copy them over your project, keeping the same paths.

## Files REMOVED / RENAMED (delete these from your project)
- `src/admin/data/mockDashboard.ts` – confirmed unused (no imports anywhere), deleted.
- `supabase/migrations/202611170001_monthly_sales_financials.sql` -> renamed `202611170005_monthly_sales_financials.sql` (it shared version 202611170001 with hero_phones).
- `supabase/migrations/202611170002_laptop_posters.sql` -> renamed `202611170006_laptop_posters.sql` (it shared version 202611170002 with happy_customer_posters).
  Contents unchanged except a header note, plus a guarded `is_admin()` definition (see below).

## Files MODIFIED
src: admin/pages/{HomepageManagement,LaptopDisplay,NotificationsSettings,ShopSalesRecords}.tsx, admin/pages/{homepage-management,shop-sales}.css,
admin/services/{laptopService,shopSalesService}.ts, admin/types/shopSales.ts, components/{HappyCustomers.tsx,HappyCustomers.css,MacBookPosterCarousel.tsx},
components/contact/ContactForm.tsx, data/{CatalogueContext.tsx,customerPosters.ts,laptopPosters.ts,macs.ts,products.ts,repository.ts}, lib/contactService.ts
supabase: migrations/202611170003_store_settings.sql (guarded `is_admin()` added)

## NEW files
- `supabase/migrations/202611200001_unify_homepage_banners.sql`
- `supabase/migrations/202611200002_happy_customer_reviews.sql`
- `supabase/migrations/202611200003_notification_integrations.sql`
- `supabase/functions/send-notification-emails/index.ts` (server-side e-mail sender, Resend)
- `supabase/diagnostics/verify_notifications_schema.sql`

## What was done
1. **Mac catalogue** – `repository.ts` now maps `products.category = 'mac'` (same tables as every other category: products, product_colors, product_variants, product_specs). Family from name, screen/chip/memory from specs, storage + lowest price from available variants, colours from product_colors -> variant colour names -> main image. Existing Mac page filters/search/sort are untouched.
2. **Banners** – `homepage_promotional_posters` is now the single table. The public carousel read it already; the admin Laptop Display page wrote a different table (`laptop_posters`) and `listBanners()` read a table (`homepage_banners`) that no migration creates. Admin service, data layer and `listBanners()` now use `homepage_promotional_posters`; migration adds a `description` column, copies existing `laptop_posters` rows (none deleted) and keeps the 8-poster limit in the database.
3. **Happy Customers** – new nullable columns `customer_name`, `review_text`, `rating (1-5)`. Admin can add (with details), edit details, replace image, reorder, publish/unpublish, delete. Public section shows the saved name, review and rating; the previously hard-coded "★★★★★" is gone (no rating = no stars). Orbit layout/animation untouched. Works with poster images alone until the migration is applied.
4. **Notifications** – see below.
5. **Cleanup** – mockDashboard removed; debug `console.log` in CatalogueContext removed (error logging kept).

### Notifications detail
- Customer: contact form vs "Enquire Now" -> `new_contact_submission` / `new_website_enquiry`; `enquiry_updated` / `enquiry_resolved` fire when `contact_messages.status` changes. Admin changes status from the notification row menu in the existing Notifications page.
- Inventory: low/out-of-stock and adjust_stock events already existed; added coverage for direct quantity edits (Products page / pre-owned), de-duplicated against adjust_stock.
- Sales: new-sale event already existed; added `cancel_shop_sale` and `correct_shop_sale` (owner-only RPCs), UI actions on Shop Sales rows, daily/monthly summary functions (pg_cron schedule). Cancelled sales are excluded from totals.
- `create_store_notification` now honours event preference, dashboard channel and e-mail channel; e-mails are queued in `notification_deliveries` (unique per notification) and sent by the Edge Function with secrets kept server-side. WhatsApp is blocked at database level.
- The `notification_preferences … schema cache` error: the migration file exists in `202611180002_notifications.sql`, but nothing in the files proves it was applied to YOUR Supabase project. The page previously swallowed the real error message (Supabase errors are not `Error` instances); it now shows the real message and the exact fix. Use `supabase/diagnostics/verify_notifications_schema.sql`.

## STILL REQUIRES YOUR ACTION (not verifiable from the files)
1. Apply migrations in order to the live project (new: 202611200001, 200002, 200003; and confirm 202611180002 really exists in the database). Then `notify pgrst, 'reload schema';`.
2. `public.is_admin()` was used by store_settings and laptop_posters but defined nowhere; a guarded definition was added to those two files. If those migrations were already applied with a custom `is_admin()`, nothing changes.
3. Admin account must have `app_metadata.role = 'admin'` in Supabase (all RLS depends on it).
4. Enable `pg_cron` for daily/monthly summaries, otherwise they never run.
5. E-mail: deploy the Edge Function, set secrets `RESEND_API_KEY`, `NOTIFICATION_FROM_EMAIL`, `NOTIFICATION_WORKER_SECRET`, verify the sender domain in Resend, and schedule the function every minute. Until then no e-mail is sent.
6. WhatsApp: unavailable by design.
7. Sale correction changes price/cost/customer/notes only; changing quantity = cancel and re-record.

## Test results – be aware
- **TypeScript check / production build: NOT run.** The upload has no `package.json`, `tsconfig` or `node_modules`, and the sandbox has no network. As a proxy I compared TypeScript errors before/after using stub-less `tsc`: no new type errors other than implicit-any noise from missing React types; mockDashboard's own errors disappeared. Please run `npx tsc --noEmit` and `npm run build` locally.
- No browser, Supabase, Edge Function or pg_cron testing was possible. Nothing above should be considered verified end-to-end until you apply the migrations and test.

## Remaining warnings / noticed but not changed
- `src/pages/ShopSalesRecords.tsx` + `src/pages/shop-sales.css` look like an unused duplicate of the admin page (not imported anywhere). Left in place.
- `src/lib/catalogueRules.ts` uses `b.showArrow`, which does not exist on the `Banner` type (pre-existing; `liveBanners` is unused).
- `PromotionBanner` / `PromoSection` components are not used by the homepage (left, may be reserved features).
- Customer names/reviews entered in Happy Customers are shown publicly when published.
