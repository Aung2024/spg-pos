-- Sale-only labour overrides are keyed by item ID and stored on the voucher lines.
-- With no override, existing clients continue to use inventory labour fees.
drop function public.create_sale(uuid[], jsonb, bigint, text, text, bigint, bigint);
create function public.create_sale(
  p_item_ids        uuid[],
  p_customer        jsonb default '{}'::jsonb,
  p_discount        bigint default 0,
  p_payment_method  text default 'cash',
  p_note            text default null,
  p_expected_total  bigint default null,
  p_expected_government_price bigint default null,
  p_labour_fees jsonb default null
) returns public.sales
language plpgsql security definer set search_path = public as $$
declare
  v_role      public.app_role := public.auth_role();
  v_gold      bigint;
  v_government bigint;
  v_gpk       numeric;
  v_tax_pct   numeric;
  v_ids       uuid[];
  v_available int;
  v_subtotal  bigint;
  v_tax       bigint;
  v_sale      public.sales;
begin
  if v_role is null or v_role not in ('admin', 'sales') then
    raise exception 'FORBIDDEN: only admin or sales can make sales' using errcode = '42501';
  end if;
  select array_agg(distinct x) into v_ids from unnest(p_item_ids) x where x is not null;
  if v_ids is null then
    raise exception 'EMPTY_CART: no items selected';
  end if;
  select
    (select price_per_kyat from public.gold_prices where rate = 'A' order by id desc limit 1),
    (select price_per_kyat from public.gold_prices where rate = 'G' order by id desc limit 1)
    into v_gold, v_government;
  if v_gold is null or v_government is null then
    raise exception 'NO_GOLD_PRICE: set both gold prices first';
  end if;
  if p_expected_government_price is not null and p_expected_government_price <> v_government then
    raise exception 'PRICE_CHANGED: government reference price changed';
  end if;
  p_discount := coalesce(p_discount, 0);
  if p_discount < 0 then
    raise exception 'BAD_DISCOUNT: discount cannot be negative';
  end if;

  select grams_per_kyat, tax_percent into v_gpk, v_tax_pct from public.settings;

  -- Lock the rows, then re-check availability (a concurrent sale may have just committed).
  perform 1 from public.items where id = any (v_ids) order by id for update;
  select count(*) into v_available from public.items where id = any (v_ids) and status = 'in_stock';
  if v_available <> cardinality(v_ids) then
    raise exception 'ITEM_NOT_AVAILABLE: one or more items are already sold or removed';
  end if;

  if p_labour_fees is not null then
    if jsonb_typeof(p_labour_fees) <> 'object' then
      raise exception 'BAD_LABOUR: expected item fees';
    end if;
    if (select count(*) from jsonb_object_keys(p_labour_fees)) <> cardinality(v_ids)
       or exists (
         select 1 from unnest(v_ids) as x(id)
         where jsonb_typeof(p_labour_fees -> x.id::text) is distinct from 'number'
            or (p_labour_fees ->> x.id::text) !~ '^[0-9]+$'
       ) then
      raise exception 'BAD_LABOUR: provide a nonnegative whole MMK fee for each item';
    end if;
  end if;

  select sum(public.item_price(i, v_gold, v_gpk) - i.labour_fee
             + coalesce((p_labour_fees ->> i.id::text)::bigint, i.labour_fee)) into v_subtotal
  from public.items i where i.id = any (v_ids);

  if p_discount > v_subtotal then
    raise exception 'BAD_DISCOUNT: discount is larger than the subtotal';
  end if;
  v_tax := round((v_subtotal - p_discount) * v_tax_pct / 100)::bigint;

  -- The cashier quoted a price; refuse if the gold price moved in the meantime.
  if p_expected_total is not null and p_expected_total <> v_subtotal - p_discount + v_tax then
    raise exception 'PRICE_CHANGED: prices changed — please review the cart (now %)', v_subtotal - p_discount + v_tax;
  end if;

  insert into public.sales (
    voucher_no, customer_name, customer_phone, customer_address,
    government_price_per_kyat, gold_price_per_kyat, grams_per_kyat, subtotal, discount, tax, total,
    payment_method, note, sold_by
  ) values (
    'SPG-' || to_char(now() at time zone 'Asia/Yangon', 'YYMMDD') || '-' || lpad(nextval('public.voucher_seq')::text, 5, '0'),
    nullif(btrim(p_customer ->> 'name'), ''),
    nullif(btrim(p_customer ->> 'phone'), ''),
    nullif(btrim(p_customer ->> 'address'), ''),
    v_government, v_gold, v_gpk, v_subtotal, p_discount, v_tax, v_subtotal - p_discount + v_tax,
    coalesce(p_payment_method, 'cash'), nullif(btrim(p_note), ''), auth.uid()
  ) returning * into v_sale;

  insert into public.sale_items (
    sale_id, item_id, code, name, category_id, category_my, category_en, purity,
    weight_kyat, weight_pae, weight_yway, weight_grams,
    wastage_kyat, wastage_pae, wastage_yway, labour_fee, total_weight_kyat, line_price, government_gold_amount
  )
  select v_sale.id, i.id, i.code, i.name, c.id, c.name_my, c.name_en, i.purity,
         i.weight_kyat, i.weight_pae, i.weight_yway, i.weight_grams,
         i.wastage_kyat, i.wastage_pae, i.wastage_yway, fees.labour,
         public.item_total_weight_kyat(i, v_gpk), public.item_price(i, v_gold, v_gpk) - i.labour_fee + fees.labour,
         public.item_price(i, v_government, v_gpk) - i.labour_fee
  from public.items i join public.categories c on c.id = i.category_id
  cross join lateral (
    select coalesce((p_labour_fees ->> i.id::text)::bigint, i.labour_fee) as labour
  ) fees
  where i.id = any (v_ids)
  order by i.code;

  update public.items set status = 'sold' where id = any (v_ids);

  return v_sale;
end $$;

revoke execute on function public.create_sale(uuid[], jsonb, bigint, text, text, bigint, bigint, jsonb) from public, anon;
grant execute on function public.create_sale(uuid[], jsonb, bigint, text, text, bigint, bigint, jsonb) to authenticated;
