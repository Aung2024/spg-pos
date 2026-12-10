-- =====================================================================
-- SPG POS — initial schema
-- Roles: admin (everything) · account (expenses + gold price) · sales (POS)
-- Money is integer MMK (bigint). Weights are numeric in ကျပ် / ပဲ / ရွေး.
-- =====================================================================

create type public.app_role as enum ('admin', 'account', 'sales');
create type public.item_status as enum ('in_stock', 'sold', 'removed');
create type public.sale_status as enum ('completed', 'void');

-- ---------------------------------------------------------------------
-- Profiles (one per auth user)
-- ---------------------------------------------------------------------
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text not null default '',
  username    text,
  role        public.app_role not null default 'sales',
  active      boolean not null default false,
  created_at  timestamptz not null default now()
);

-- Role comes from app_metadata, which only the service role (our Edge Function) can set.
-- Users created any other way start inactive and must be activated by an admin.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_role text := new.raw_app_meta_data ->> 'role';
begin
  insert into public.profiles (id, full_name, username, role, active)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    split_part(new.email, '@', 1),
    case when v_role in ('admin', 'account', 'sales') then v_role::public.app_role else 'sales' end,
    coalesce(v_role in ('admin', 'account', 'sales'), false)
  );
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Current user's role, or null when not signed in / deactivated.
create function public.auth_role() returns public.app_role
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid() and active
$$;

-- Never leave the shop without an active admin.
create function public.protect_last_admin() returns trigger
language plpgsql set search_path = public as $$
begin
  if (tg_op = 'DELETE' or new.role <> 'admin' or not new.active)
     and old.role = 'admin' and old.active
     and not exists (select 1 from public.profiles
                     where role = 'admin' and active and id <> old.id) then
    raise exception 'LAST_ADMIN: at least one active admin is required';
  end if;
  return coalesce(new, old);
end $$;

create trigger profiles_protect_last_admin before update or delete on public.profiles
  for each row execute function public.protect_last_admin();

-- ---------------------------------------------------------------------
-- Settings (singleton row)
-- ---------------------------------------------------------------------
create table public.settings (
  id               boolean primary key default true check (id),
  grams_per_kyat   numeric not null default 16.329325 check (grams_per_kyat > 0),
  tax_percent      numeric not null default 0 check (tax_percent between 0 and 100),
  shop_name        text not null default 'ရွှေပင်ကြီး',
  shop_subtitle    text not null default 'စိန်ရွှေရတနာဆိုင်',
  shop_address     text not null default 'အမှတ် (၂၃၄)၊ သုဓမ္မာလမ်း၊ (ည)ရပ်ကွက်၊ မြောက်ဥက္ကလာပမြို့နယ်၊ ရန်ကုန်မြို့။',
  shop_phone       text not null default '09 773 2222 81',
  shop_tagline     text not null default 'စိန်ရွှေရတနာများ နေ့စဉ်နေ့တိုင်း အလုံးအရင်းနဲ့ ဝင်ပါစေ...',
  voucher_terms    text not null default 'ဈေးချင်းတူ အထည်မပျက် ပြန်သွင်းပြန်လဲပါက အလျော့တွက်သာ လျော့ပါမည်။' || chr(10) ||
                                         'အပြင်ထည်ပစ္စည်းများကို ဆိုင်ထည်ပစ္စည်းများဖြင့် ပေါက်ဈေးအတိုင်း လဲလှယ်ပေးပါသည်။',
  voucher_footer   text not null default 'ရွှေပင်ကြီး ဆိုင်များအားလုံးတွင် ပိတ်ရက်မရှိ စနစ်တူဖြင့် ပြုလုပ်ရောင်းချလဲလှယ်နိုင်ပါသည်။',
  updated_at       timestamptz not null default now()
);
insert into public.settings default values;

-- ---------------------------------------------------------------------
-- Gold price history (append-only; current = latest row)
-- ---------------------------------------------------------------------
create table public.gold_prices (
  id              bigint generated always as identity primary key,
  price_per_kyat  bigint not null check (price_per_kyat > 0),
  note            text,
  set_by          uuid references public.profiles (id) default auth.uid(),
  created_at      timestamptz not null default now()
);

create function public.current_gold_price() returns bigint
language sql stable security definer set search_path = public as $$
  select price_per_kyat from public.gold_prices order by id desc limit 1
$$;

-- ---------------------------------------------------------------------
-- Categories & items
-- ---------------------------------------------------------------------
create table public.categories (
  id       smallint generated always as identity primary key,
  prefix   text not null unique check (prefix ~ '^[A-Z]{1,3}$'),
  name_my  text not null,
  name_en  text not null,
  sort     smallint not null default 0
);

insert into public.categories (prefix, name_my, name_en, sort) values
  ('N',  'ဆွဲကြိုး',   'Necklace',   1),
  ('HC', 'ဟန်းချိန်း', 'Hand Chain', 2),
  ('B',  'လက်ကောက်',  'Bracelet',   3),
  ('R',  'လက်စွပ်',   'Ring',       4),
  ('P',  'ဆွဲသီး',     'Pendant',    5),
  ('E',  'နားဆွဲ',     'Earring',    6);

create table public.items (
  id            uuid primary key default gen_random_uuid(),
  code          text not null unique check (code <> '' and code = upper(btrim(code))),
  category_id   smallint not null references public.categories (id),
  name          text not null default '',
  purity        numeric not null default 15 check (purity > 0 and purity <= 16),
  weight_kyat   numeric check (weight_kyat >= 0),
  weight_pae    numeric check (weight_pae >= 0),
  weight_yway   numeric check (weight_yway >= 0),
  weight_grams  numeric check (weight_grams >= 0),
  wastage_kyat  numeric check (wastage_kyat >= 0),
  wastage_pae   numeric check (wastage_pae >= 0),
  wastage_yway  numeric check (wastage_yway >= 0),
  labour_fee    bigint not null default 0 check (labour_fee >= 0),
  status        public.item_status not null default 'in_stock',
  notes         text,
  created_by    uuid references public.profiles (id) default auth.uid(),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index items_category_idx on public.items (category_id);
create index items_status_idx on public.items (status);

create function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;

create trigger items_touch before update on public.items
  for each row execute function public.touch_updated_at();
create trigger settings_touch before update on public.settings
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------
-- Pricing — mirrors src/lib/pricing.ts and the Excel formula exactly:
--   ROUND((weight + wastage) * gold * purity/16, 0) + labour
-- ---------------------------------------------------------------------
create function public.item_weight_kyat(i public.items, gpk numeric) returns numeric
language sql immutable as $$
  select case
    when coalesce(i.weight_kyat, 0) + coalesce(i.weight_pae, 0) + coalesce(i.weight_yway, 0) > 0
      then coalesce(i.weight_kyat, 0) + coalesce(i.weight_pae, 0) / 16 + coalesce(i.weight_yway, 0) / 128
    else coalesce(i.weight_grams, 0) / gpk
  end
$$;

create function public.item_total_weight_kyat(i public.items, gpk numeric) returns numeric
language sql immutable as $$
  select public.item_weight_kyat(i, gpk)
       + coalesce(i.wastage_kyat, 0) + coalesce(i.wastage_pae, 0) / 16 + coalesce(i.wastage_yway, 0) / 128
$$;

create function public.item_price(i public.items, gold bigint, gpk numeric) returns bigint
language sql immutable as $$
  select (round(public.item_total_weight_kyat(i, gpk) * gold * i.purity / 16))::bigint + coalesce(i.labour_fee, 0)
$$;

create view public.items_priced with (security_invoker = true) as
select
  i.*,
  c.prefix,
  c.name_my as category_my,
  c.name_en as category_en,
  public.item_total_weight_kyat(i, s.grams_per_kyat) as total_weight_kyat,
  public.item_price(i, g.price, s.grams_per_kyat)    as current_price
from public.items i
join public.categories c on c.id = i.category_id
cross join public.settings s
cross join (select public.current_gold_price() as price) g;

-- Next free code for a prefix, e.g. 'R' -> 'R-0058'.
create function public.next_item_code(p_prefix text) returns text
language sql stable security definer set search_path = public as $$
  select upper(p_prefix) || '-' || lpad((coalesce(max((substring(code from '-(\d+)$'))::int), 0) + 1)::text, 4, '0')
  from public.items
  where code like upper(p_prefix) || '-%'
$$;

-- ---------------------------------------------------------------------
-- Sales
-- ---------------------------------------------------------------------
create sequence public.voucher_seq;

create table public.sales (
  id                   uuid primary key default gen_random_uuid(),
  voucher_no           text not null unique,
  customer_name        text,
  customer_phone       text,
  customer_address     text,
  gold_price_per_kyat  bigint not null,
  grams_per_kyat       numeric not null,
  subtotal             bigint not null,
  discount             bigint not null default 0 check (discount >= 0),
  tax                  bigint not null default 0 check (tax >= 0),
  total                bigint not null check (total >= 0),
  payment_method       text not null default 'cash'
                         check (payment_method in ('cash', 'kbzpay', 'wavepay', 'ayapay', 'bank')),
  note                 text,
  status               public.sale_status not null default 'completed',
  void_reason          text,
  voided_by            uuid references public.profiles (id),
  voided_at            timestamptz,
  sold_by              uuid not null references public.profiles (id),
  created_at           timestamptz not null default now()
);
create index sales_created_idx on public.sales (created_at desc);
create index sales_sold_by_idx on public.sales (sold_by);

create table public.sale_items (
  id            bigint generated always as identity primary key,
  sale_id       uuid not null references public.sales (id) on delete cascade,
  item_id       uuid not null references public.items (id),
  code          text not null,
  name          text not null,
  category_id   smallint not null references public.categories (id),
  category_my   text not null,
  category_en   text not null,
  purity        numeric not null,
  weight_kyat   numeric,
  weight_pae    numeric,
  weight_yway   numeric,
  weight_grams  numeric,
  wastage_kyat  numeric,
  wastage_pae   numeric,
  wastage_yway  numeric,
  labour_fee    bigint not null,
  total_weight_kyat numeric not null,
  line_price    bigint not null
);
create index sale_items_sale_idx on public.sale_items (sale_id);
create index sale_items_item_idx on public.sale_items (item_id);

-- Atomic checkout. Prices are always recomputed here from the current gold price;
-- anything the browser calculated is display-only.
create function public.create_sale(
  p_item_ids        uuid[],
  p_customer        jsonb default '{}'::jsonb,
  p_discount        bigint default 0,
  p_payment_method  text default 'cash',
  p_note            text default null,
  p_expected_total  bigint default null
) returns public.sales
language plpgsql security definer set search_path = public as $$
declare
  v_role      public.app_role := public.auth_role();
  v_gold      bigint := public.current_gold_price();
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
  if v_gold is null then
    raise exception 'NO_GOLD_PRICE: set the gold price first';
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

  select sum(public.item_price(i, v_gold, v_gpk)) into v_subtotal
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
    gold_price_per_kyat, grams_per_kyat, subtotal, discount, tax, total,
    payment_method, note, sold_by
  ) values (
    'SPG-' || to_char(now() at time zone 'Asia/Yangon', 'YYMMDD') || '-' || lpad(nextval('public.voucher_seq')::text, 5, '0'),
    nullif(btrim(p_customer ->> 'name'), ''),
    nullif(btrim(p_customer ->> 'phone'), ''),
    nullif(btrim(p_customer ->> 'address'), ''),
    v_gold, v_gpk, v_subtotal, p_discount, v_tax, v_subtotal - p_discount + v_tax,
    coalesce(p_payment_method, 'cash'), nullif(btrim(p_note), ''), auth.uid()
  ) returning * into v_sale;

  insert into public.sale_items (
    sale_id, item_id, code, name, category_id, category_my, category_en, purity,
    weight_kyat, weight_pae, weight_yway, weight_grams,
    wastage_kyat, wastage_pae, wastage_yway, labour_fee, total_weight_kyat, line_price
  )
  select v_sale.id, i.id, i.code, i.name, c.id, c.name_my, c.name_en, i.purity,
         i.weight_kyat, i.weight_pae, i.weight_yway, i.weight_grams,
         i.wastage_kyat, i.wastage_pae, i.wastage_yway, i.labour_fee,
         public.item_total_weight_kyat(i, v_gpk), public.item_price(i, v_gold, v_gpk)
  from public.items i join public.categories c on c.id = i.category_id
  where i.id = any (v_ids)
  order by i.code;

  update public.items set status = 'sold' where id = any (v_ids);

  return v_sale;
end $$;

-- Admin-only: cancel a sale and put its items back in stock.
create function public.void_sale(p_sale_id uuid, p_reason text) returns public.sales
language plpgsql security definer set search_path = public as $$
declare
  v_sale public.sales;
begin
  if public.auth_role() is distinct from 'admin' then
    raise exception 'FORBIDDEN: only admin can void sales' using errcode = '42501';
  end if;
  if coalesce(btrim(p_reason), '') = '' then
    raise exception 'REASON_REQUIRED: give a reason for voiding';
  end if;

  update public.sales
     set status = 'void', void_reason = btrim(p_reason), voided_by = auth.uid(), voided_at = now()
   where id = p_sale_id and status = 'completed'
  returning * into v_sale;
  if v_sale.id is null then
    raise exception 'NOT_FOUND: sale not found or already void';
  end if;

  update public.items set status = 'in_stock'
   where status = 'sold' and id in (select item_id from public.sale_items where sale_id = p_sale_id);

  return v_sale;
end $$;

-- ---------------------------------------------------------------------
-- Expenses
-- ---------------------------------------------------------------------
create table public.expense_categories (
  id       smallint generated always as identity primary key,
  name_my  text not null,
  name_en  text not null,
  active   boolean not null default true,
  sort     smallint not null default 0
);

insert into public.expense_categories (name_my, name_en, sort) values
  ('ဆိုင်ခန်းငှားခ',        'Shop rent',        1),
  ('ဝန်ထမ်းလစာ',          'Staff salary',     2),
  ('လျှပ်စစ်မီတာခ',        'Electricity',      3),
  ('ဖုန်း / အင်တာနက်',     'Phone / Internet', 4),
  ('ရွှေ / ပစ္စည်းဝယ်ယူ',   'Stock purchase',   5),
  ('ဆိုင်သုံးပစ္စည်း',       'Shop supplies',    6),
  ('သယ်ယူပို့ဆောင်ခ',      'Transport',        7),
  ('စားသောက်စရိတ်',        'Meals',            8),
  ('ပြုပြင်ထိန်းသိမ်းခ',     'Maintenance',      9),
  ('အခွန် / လိုင်စင်ကြေး',  'Tax / Licences',   10),
  ('အထွေထွေ',             'Other',            11);

create function public.yangon_today() returns date language sql stable as $$
  select (now() at time zone 'Asia/Yangon')::date
$$;

create table public.expenses (
  id            uuid primary key default gen_random_uuid(),
  expense_date  date not null default public.yangon_today(),
  category_id   smallint not null references public.expense_categories (id),
  amount        bigint not null check (amount > 0),
  description   text,
  receipt_path  text,
  created_by    uuid not null references public.profiles (id) default auth.uid(),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index expenses_date_idx on public.expenses (expense_date desc);

create trigger expenses_touch before update on public.expenses
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------
-- Dashboard (admin) — one round trip
-- ---------------------------------------------------------------------
create function public.dashboard_summary(p_from date, p_to date) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_gold bigint := public.current_gold_price();
  v_gpk  numeric := (select grams_per_kyat from public.settings);
  v_result jsonb;
begin
  if public.auth_role() is distinct from 'admin' then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  with s as (
    select * from public.sales
    where status = 'completed'
      and (created_at at time zone 'Asia/Yangon')::date between p_from and p_to
  ), si as (
    select si.* from public.sale_items si join s on s.id = si.sale_id
  ), e as (
    select * from public.expenses where expense_date between p_from and p_to
  )
  select jsonb_build_object(
    'sales_total',    coalesce((select sum(total) from s), 0),
    'sales_count',    (select count(*) from s),
    'items_sold',     (select count(*) from si),
    'discount_total', coalesce((select sum(discount) from s), 0),
    'expense_total',  coalesce((select sum(amount) from e), 0),
    'sales_by_day',   coalesce((select jsonb_agg(d order by d.day) from (
                        select (created_at at time zone 'Asia/Yangon')::date as day, sum(total) as total, count(*) as count
                        from s group by 1) d), '[]'::jsonb),
    'sales_by_category', coalesce((select jsonb_agg(c order by c.total desc) from (
                        select category_my, category_en, count(*) as count, sum(line_price) as total
                        from si group by 1, 2) c), '[]'::jsonb),
    'expenses_by_category', coalesce((select jsonb_agg(c order by c.total desc) from (
                        select ec.name_my, ec.name_en, sum(e.amount) as total
                        from e join public.expense_categories ec on ec.id = e.category_id group by 1, 2) c), '[]'::jsonb),
    'stock_count',    (select count(*) from public.items where status = 'in_stock'),
    'stock_value',    coalesce((select sum(public.item_price(i, v_gold, v_gpk)) from public.items i where status = 'in_stock'), 0),
    'stock_weight_kyat', coalesce((select sum(public.item_weight_kyat(i, v_gpk)) from public.items i where status = 'in_stock'), 0)
  ) into v_result;

  return v_result;
end $$;

-- =====================================================================
-- Row Level Security
-- =====================================================================
alter table public.profiles           enable row level security;
alter table public.settings           enable row level security;
alter table public.gold_prices        enable row level security;
alter table public.categories         enable row level security;
alter table public.items              enable row level security;
alter table public.sales              enable row level security;
alter table public.sale_items         enable row level security;
alter table public.expense_categories enable row level security;
alter table public.expenses           enable row level security;

-- Profiles: staff can see names (for "sold by"), you can always see yourself; only admin changes them.
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.auth_role() is not null);
create policy profiles_admin_update on public.profiles for update to authenticated
  using (public.auth_role() = 'admin') with check (public.auth_role() = 'admin');

-- Settings
create policy settings_select on public.settings for select to authenticated
  using (public.auth_role() is not null);
create policy settings_admin_update on public.settings for update to authenticated
  using (public.auth_role() = 'admin') with check (public.auth_role() = 'admin');

-- Gold prices: everyone reads; admin & account add (never edit history).
create policy gold_select on public.gold_prices for select to authenticated
  using (public.auth_role() is not null);
create policy gold_insert on public.gold_prices for insert to authenticated
  with check (public.auth_role() in ('admin', 'account') and set_by = auth.uid());

-- Categories
create policy categories_select on public.categories for select to authenticated
  using (public.auth_role() is not null);
create policy categories_admin_all on public.categories for all to authenticated
  using (public.auth_role() = 'admin') with check (public.auth_role() = 'admin');

-- Items: admin/account see everything; sales see only what is in stock. Admin writes.
create policy items_select on public.items for select to authenticated
  using (public.auth_role() in ('admin', 'account') or (public.auth_role() = 'sales' and status = 'in_stock'));
create policy items_admin_insert on public.items for insert to authenticated
  with check (public.auth_role() = 'admin');
create policy items_admin_update on public.items for update to authenticated
  using (public.auth_role() = 'admin') with check (public.auth_role() = 'admin');
create policy items_admin_delete on public.items for delete to authenticated
  using (public.auth_role() = 'admin');

-- Sales: written only through create_sale / void_sale.
create policy sales_select on public.sales for select to authenticated
  using (public.auth_role() in ('admin', 'account') or (public.auth_role() = 'sales' and sold_by = auth.uid()));
create policy sale_items_select on public.sale_items for select to authenticated
  using (exists (select 1 from public.sales s where s.id = sale_id));

-- Expense categories
create policy expcat_select on public.expense_categories for select to authenticated
  using (public.auth_role() in ('admin', 'account'));
create policy expcat_admin_all on public.expense_categories for all to authenticated
  using (public.auth_role() = 'admin') with check (public.auth_role() = 'admin');

-- Expenses: admin full; account adds, views, and may fix its own entries on the day they were made.
create policy expenses_select on public.expenses for select to authenticated
  using (public.auth_role() in ('admin', 'account'));
create policy expenses_insert on public.expenses for insert to authenticated
  with check (public.auth_role() in ('admin', 'account') and created_by = auth.uid());
create policy expenses_update on public.expenses for update to authenticated
  using (public.auth_role() = 'admin'
         or (public.auth_role() = 'account' and created_by = auth.uid()
             and (created_at at time zone 'Asia/Yangon')::date = public.yangon_today()))
  with check (public.auth_role() = 'admin'
         or (public.auth_role() = 'account' and created_by = auth.uid()));
create policy expenses_admin_delete on public.expenses for delete to authenticated
  using (public.auth_role() = 'admin');

-- =====================================================================
-- Privileges: nothing for anonymous visitors.
-- =====================================================================
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
revoke execute on all functions in schema public from public, anon;
grant execute on function
  public.auth_role(), public.current_gold_price(), public.next_item_code(text),
  public.create_sale(uuid[], jsonb, bigint, text, text, bigint), public.void_sale(uuid, text),
  public.dashboard_summary(date, date), public.yangon_today(),
  public.item_price(public.items, bigint, numeric),
  public.item_weight_kyat(public.items, numeric),
  public.item_total_weight_kyat(public.items, numeric)
to authenticated;
-- Column defaults call auth.uid(); sales are inserted only by create_sale.
revoke insert, update, delete on public.sales, public.sale_items from authenticated;

-- =====================================================================
-- Storage: private bucket for expense receipts
-- =====================================================================
insert into storage.buckets (id, name, public) values ('receipts', 'receipts', false)
  on conflict (id) do nothing;

create policy receipts_select on storage.objects for select to authenticated
  using (bucket_id = 'receipts' and public.auth_role() in ('admin', 'account'));
create policy receipts_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'receipts' and public.auth_role() in ('admin', 'account'));
create policy receipts_admin_delete on storage.objects for delete to authenticated
  using (bucket_id = 'receipts' and public.auth_role() = 'admin');

-- =====================================================================
-- Realtime: push gold price changes to every open POS screen.
-- =====================================================================
alter publication supabase_realtime add table public.gold_prices;
