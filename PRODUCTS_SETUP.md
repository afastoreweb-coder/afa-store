# Products Management setup

1. Run `supabase/migrations/202611130001_admin_products_management.sql` in the Supabase SQL editor. It only adds columns, one owner-only table (`product_private_details`) and RLS policies; nothing is dropped or renamed. It assumes `products.id` is a `uuid`.
2. Give the owner account the admin role (Supabase dashboard > Authentication > Users > edit raw app metadata): `{ "role": "admin" }`. The `/admin/products` page and all writes require it.
3. Build with `VITE_DATA_MODE=supabase` and the `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` values set.
4. Product images upload to the existing `product-images` bucket (or `VITE_SUPABASE_RENDER_BUCKET`).

Storefront compatibility: `products.is_published` is kept equal to `status = 'published' AND is_visible`, so customer pages keep working unchanged.
