-- AFA Store — monthly sales financial reporting
-- Additive migration. Legacy sales remain NULL for purchase cost; no historical values are fabricated.

alter table public.shop_sales
  add column if not exists unit_purchase_cost_lkr numeric(14,2)
  check (unit_purchase_cost_lkr is null or unit_purchase_cost_lkr >= 0);

-- Disable the former sale RPC so new sales must include the purchase-cost snapshot.
revoke all on function public.record_shop_sale(text, uuid, integer, numeric, text, text) from public, anon, authenticated;

create or replace function public.record_shop_sale(
  p_item_type text,
  p_item_id uuid,
  p_quantity integer,
  p_unit_price_lkr numeric,
  p_unit_purchase_cost_lkr numeric,
  p_customer text default null,
  p_notes text default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_adjust jsonb;
  v_hist public.stock_adjustments%rowtype;
  v_sale public.shop_sales%rowtype;
  v_invoice text := 'SALE-' || to_char(now() at time zone 'Asia/Colombo','YYYYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,6));
begin
  if not public.stock_is_owner() then
    raise exception 'Only the store owner can record shop sales.' using errcode = '42501';
  end if;
  if p_item_type not in ('new','pre_owned') then raise exception 'Unknown product type.'; end if;
  if p_quantity is null or p_quantity < 1 then raise exception 'Quantity must be at least one.'; end if;
  if p_unit_price_lkr is null or p_unit_price_lkr <= 0 then raise exception 'Enter a valid selling price.'; end if;
  if p_unit_purchase_cost_lkr is null or p_unit_purchase_cost_lkr < 0 then raise exception 'Enter a valid unit purchase cost.'; end if;
  if char_length(coalesce(p_customer,'')) > 120 then raise exception 'Customer details are limited to 120 characters.'; end if;
  if char_length(coalesce(p_notes,'')) > 200 then raise exception 'Sale notes are limited to 200 characters.'; end if;

  v_adjust := public.adjust_stock(p_item_type, p_item_id, 'decrease', p_quantity, 'shop_sale', v_invoice, nullif(btrim(coalesce(p_notes,'')), ''));
  select * into v_hist from public.stock_adjustments where id = (v_adjust->>'history_id')::uuid;

  insert into public.shop_sales (
    invoice_no,item_type,item_id,product_name,product_label,category,quantity,
    unit_price_lkr,unit_purchase_cost_lkr,total_amount_lkr,customer,notes,recorded_by,recorded_by_email
  ) values (
    v_invoice,p_item_type,p_item_id,v_hist.item_name,v_hist.item_label,v_hist.category,p_quantity,
    p_unit_price_lkr,p_unit_purchase_cost_lkr,round(p_quantity * p_unit_price_lkr,2),
    nullif(btrim(coalesce(p_customer,'')),''),nullif(btrim(coalesce(p_notes,'')),''),auth.uid(),auth.jwt()->>'email'
  ) returning * into v_sale;
  return to_jsonb(v_sale);
end $$;

revoke all on function public.record_shop_sale(text,uuid,integer,numeric,numeric,text,text) from public, anon;
grant execute on function public.record_shop_sale(text,uuid,integer,numeric,numeric,text,text) to authenticated;

-- Financial rows remain protected by the existing owner-only RLS policy on shop_sales.
-- This migration does not add public policies or grants.
