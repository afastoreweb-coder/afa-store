-- AFA Store: admin-managed specifications and highlights.
-- Additive only: reuses the existing public.product_specs table (one row per product) and adds two optional JSON columns.
--   spec_items : [{ "label": "Chip", "value": "A18 Pro", "visible": true, "ref": { "group": "performance", "key": "chip" } }, ...]
--                ordered list; only visible, non-empty rows are shown on the public product page.
--   highlights : [{ "title": "A18 Pro Chip", "text": "Next-gen performance", "icon": "cpu", "visible": true }, ...]
-- Existing rows, data, RLS policies and the display / camera / performance columns are untouched. Safe to run more than once.

alter table public.product_specs add column if not exists spec_items jsonb;
alter table public.product_specs add column if not exists highlights jsonb;

comment on column public.product_specs.spec_items is 'Admin-managed specification rows [{label,value,visible,ref?}] in display order.';
comment on column public.product_specs.highlights is 'Admin-managed product highlights [{title,text,icon,visible}] shown beside the product on the detail page.';
