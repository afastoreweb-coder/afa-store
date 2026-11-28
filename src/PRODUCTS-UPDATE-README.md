# AFA STORE Products Management update

## Included
- `admin/pages/ProductsManagement.tsx` — Products management page and Add Product modal.
- `admin/services/productsService.ts` — product data access layer; no mock records.
- `admin/types/products.ts` — product and variant TypeScript contracts.
- `admin/admin.css` — products page styles, matching the existing dark/gold dashboard.
- Updated `admin/components/Sidebar.tsx` — Products navigation target.
- Updated `admin/components/Header.tsx` — contextual Products heading while reusing the existing header.

## Route
Add this route to the existing React Router configuration (the app/router files were not included in the supplied ZIP):

```tsx
import ProductsManagement from './admin/pages/ProductsManagement'

<Route path="/admin/products" element={<ProductsManagement />} />
```

Adjust the import path to match the location of your router file.

## Supabase connection requirement
The supplied ZIP did not contain the Supabase client, schema, storage bucket configuration, authentication/authorization policy, or router. The service therefore does not guess a table schema and intentionally reports a configuration error until the existing client is injected.

At the point where your existing Supabase client is available, call:

```ts
import { configureProductsClient } from './admin/services/productsService'
configureProductsClient(supabase, 'products')
```

The default table name is `products`. Confirm the actual table and column names first. The page expects a product table with fields compatible with `admin/types/products.ts`. Do not expose private fields (`purchase_cost_lkr`, supplier information, private notes/descriptions) in public customer queries. Enforce owner-only access with Supabase RLS; frontend visibility is not authorization.

## Important limitations retained deliberately
- No products, counts, prices, stock, or images have been fabricated.
- Product image files are selected in the form, but upload is not attempted because the project's real Storage bucket and policies were not supplied.
- Existing product edit and category-specific specification mapping need the actual schema to be confirmed. The UI does not silently write guessed columns.
- Archiving and visibility actions update the existing record; deletion asks for confirmation.
