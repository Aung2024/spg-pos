/**
 * Runs the real migration in PGlite (Postgres in WASM) and checks pricing, checkout and RLS
 * for each role. Supabase-managed schemas are stubbed in supabase-stub.sql.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { readFileSync, readdirSync } from 'node:fs';
import { read } from 'xlsx';
import { parseInventoryWorkbook } from '../../src/features/inventory/excelParser';

const root = new URL('../../', import.meta.url);
const db = new PGlite();
const parsed = parseInventoryWorkbook(read(readFileSync(new URL('Ref/SPG Inventory .xlsx', root))));

const ids = { admin: '', account: '', sales: '', sales2: '' };

async function asUser<T>(uid: string, fn: () => Promise<T>): Promise<T> {
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '${uid}', false);`);
  try {
    return await fn();
  } finally {
    await db.exec(`reset role; select set_config('request.jwt.claim.sub', '', false);`);
  }
}

async function one<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T> {
  const r = await db.query<T>(sql, params);
  return r.rows[0];
}

async function createUser(email: string, role: string | null) {
  const meta = role ? JSON.stringify({ role }) : '{}';
  const r = await one<{ id: string }>(
    `insert into auth.users (email, raw_app_meta_data, raw_user_meta_data) values ($1, $2, '{"full_name":"Test"}') returning id`,
    [email, meta],
  );
  return r.id;
}

async function itemId(code: string) {
  return (await one<{ id: string }>('select id from public.items where code = $1', [code])).id;
}

beforeAll(async () => {
  await db.exec(readFileSync(new URL('supabase/tests/supabase-stub.sql', root), 'utf8'));
  const migDir = new URL('supabase/migrations/', root);
  for (const f of readdirSync(migDir).filter((f) => f.endsWith('.sql')).sort()) {
    await db.exec(readFileSync(new URL(f, migDir), 'utf8'));
  }

  ids.admin = await createUser('admin@spg-pos.local', 'admin');
  ids.account = await createUser('account@spg-pos.local', 'account');
  ids.sales = await createUser('sales@spg-pos.local', 'sales');
  ids.sales2 = await createUser('sales2@spg-pos.local', 'sales');

  // Same path as scripts/import-excel.ts (service role → bypasses RLS).
  await db.query('insert into public.gold_prices (price_per_kyat) values ($1)', [parsed.goldPricePerKyat]);
  await db.query('update public.settings set grams_per_kyat = $1', [parsed.gramsPerKyat]);
  for (const it of parsed.items) {
    await db.query(
      `insert into public.items (code, category_id, name, purity, weight_kyat, weight_pae, weight_yway, weight_grams,
         wastage_kyat, wastage_pae, wastage_yway, labour_fee)
       values ($1, (select id from public.categories where prefix = $2), $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
      [it.code, it.prefix, it.name, it.purity ?? 15, it.weight_kyat, it.weight_pae, it.weight_yway, it.weight_grams,
       it.wastage_kyat, it.wastage_pae, it.wastage_yway, it.labour_fee ?? 0],
    );
  }
}, 60_000);

describe('pricing in SQL', () => {
  it('items_priced.current_price equals the Excel price for all 221 items', async () => {
    const rows = (await db.query<{ code: string; current_price: number }>(
      'select code, current_price::float8 as current_price from public.items_priced')).rows;
    const byCode = new Map(rows.map((r) => [r.code, Number(r.current_price)]));
    const mismatches = parsed.items.filter((i) => byCode.get(i.code) !== i.excelPrice)
      .map((i) => `${i.code}: sql=${byCode.get(i.code)} excel=${i.excelPrice}`);
    expect(rows).toHaveLength(221);
    expect(mismatches).toEqual([]);
  });

  it('prices follow the gold price immediately', async () => {
    await asUser(ids.account, () => db.query('insert into public.gold_prices (price_per_kyat, set_by) values (11000000, $1)', [ids.account]));
    const r = await one<{ p: number }>(`select current_price::float8 as p from public.items_priced where code = 'R-0001'`);
    // (1p 7.3y + 4y) = 0.150781 kyat × 11,000,000 × 15/16
    expect(Number(r.p)).toBe(Math.round(((1 / 16 + 7.3 / 128 + 4 / 128) * 11000000 * 15) / 16));
    await db.query('insert into public.gold_prices (price_per_kyat) values (10180000)');
  });

  it('next_item_code continues the sequence', async () => {
    expect((await one<{ c: string }>(`select public.next_item_code('R') as c`)).c).toBe('R-0058');
    expect((await one<{ c: string }>(`select public.next_item_code('HC') as c`)).c).toBe('HC-0013');
  });
});

describe('checkout', () => {
  it('requires a government reference price before checkout', async () => {
    const item = await itemId('R-0001');
    await expect(asUser(ids.sales, () => db.query('select public.create_sale($1::uuid[])', [[item]])))
      .rejects.toThrow(/NO_GOLD_PRICE/);
    await asUser(ids.account, () => db.query("insert into public.gold_prices(rate, price_per_kyat) values ('G', 8000000)"));
  });

  it('sales user can sell; prices recomputed server-side; items marked sold', async () => {
    const [a, b] = [await itemId('R-0001'), await itemId('N-0001')];
    const sale = await asUser(ids.sales, () => one<{ subtotal: string; total: string; discount: string; voucher_no: string }>(
      `select * from public.create_sale($1::uuid[], '{"name":"Ma Aye","phone":"0911"}'::jsonb, 1019, 'cash', null, $2)`,
      [[a, b], 1439019 + 1901294 - 1019]));
    expect(Number(sale.subtotal)).toBe(1439019 + 1901294);
    expect(Number(sale.total)).toBe(1439019 + 1901294 - 1019);
    expect(sale.voucher_no).toMatch(/^SPG-\d{6}-\d{5}$/);
    const st = await one<{ n: number }>(`select count(*)::int as n from public.items where id in ($1, $2) and status = 'sold'`, [a, b]);
    expect(st.n).toBe(2);
    const lines = await one<{ n: number }>(`select count(*)::int as n from public.sale_items si join public.sales s on s.id = si.sale_id where s.voucher_no = $1`, [sale.voucher_no]);
    expect(lines.n).toBe(2);
  });

  it('cannot sell an item twice', async () => {
    const a = await itemId('R-0001');
    await expect(asUser(ids.sales, () => db.query(`select public.create_sale($1::uuid[])`, [[a]])))
      .rejects.toThrow(/ITEM_NOT_AVAILABLE/);
  });

  it('rejects empty carts and oversized discounts', async () => {
    await expect(asUser(ids.sales, () => db.query(`select public.create_sale('{}'::uuid[])`))).rejects.toThrow(/EMPTY_CART/);
    const c = await itemId('R-0002');
    await expect(asUser(ids.sales, () => db.query(`select public.create_sale($1::uuid[], '{}', 999999999)`, [[c]])))
      .rejects.toThrow(/BAD_DISCOUNT/);
  });

  it('rejects the sale when the quoted total no longer matches (gold price moved)', async () => {
    const c = await itemId('R-0002');
    await expect(asUser(ids.sales, () => db.query(`select public.create_sale($1::uuid[], '{}', 0, 'cash', null, 1)`, [[c]])))
      .rejects.toThrow(/PRICE_CHANGED/);
    const st = await one<{ status: string }>(`select status from public.items where code = 'R-0002'`);
    expect(st.status).toBe('in_stock');
  });

  it('account cannot sell', async () => {
    const c = await itemId('R-0002');
    await expect(asUser(ids.account, () => db.query(`select public.create_sale($1::uuid[])`, [[c]]))).rejects.toThrow(/FORBIDDEN/);
  });

  it('sales users see only their own sales and only in-stock items', async () => {
    const mine = await asUser(ids.sales, () => one<{ n: number }>('select count(*)::int as n from public.sales'));
    const theirs = await asUser(ids.sales2, () => one<{ n: number }>('select count(*)::int as n from public.sales'));
    const lines = await asUser(ids.sales2, () => one<{ n: number }>('select count(*)::int as n from public.sale_items'));
    const sold = await asUser(ids.sales, () => one<{ n: number }>(`select count(*)::int as n from public.items where status <> 'in_stock'`));
    expect(mine.n).toBe(1);
    expect(theirs.n).toBe(0);
    expect(lines.n).toBe(0);
    expect(sold.n).toBe(0);
  });

  it('only admin can void; voiding returns items to stock', async () => {
    const sale = await one<{ id: string }>('select id from public.sales limit 1');
    await expect(asUser(ids.account, () => db.query(`select public.void_sale($1, 'x')`, [sale.id]))).rejects.toThrow(/FORBIDDEN/);
    await expect(asUser(ids.admin, () => db.query(`select public.void_sale($1, '')`, [sale.id]))).rejects.toThrow(/REASON_REQUIRED/);
    await asUser(ids.admin, () => db.query(`select public.void_sale($1, 'customer changed mind')`, [sale.id]));
    const st = await one<{ n: number }>(`select count(*)::int as n from public.items where code in ('R-0001','N-0001') and status = 'in_stock'`);
    expect(st.n).toBe(2);
    await expect(asUser(ids.admin, () => db.query(`select public.void_sale($1, 'again')`, [sale.id]))).rejects.toThrow(/NOT_FOUND/);
  });

  it('sales cannot insert into sales directly', async () => {
    await expect(asUser(ids.sales, () => db.query(
      `insert into public.sales (voucher_no, gold_price_per_kyat, grams_per_kyat, subtotal, total, sold_by) values ('X', 1, 1, 1, 1, $1)`,
      [ids.sales]))).rejects.toThrow(/permission denied/);
  });
});

describe('role permissions', () => {
  it('sales cannot set the gold price or add expenses', async () => {
    await expect(asUser(ids.sales, () => db.query('insert into public.gold_prices (price_per_kyat, set_by) values (1, $1)', [ids.sales])))
      .rejects.toThrow(/row-level security/);
    await expect(asUser(ids.sales, () => db.query('insert into public.expenses (category_id, amount, created_by) values (1, 100, $1)', [ids.sales])))
      .rejects.toThrow(/row-level security/);
  });

  it('account can add expenses but not edit inventory', async () => {
    await asUser(ids.account, () => db.query('insert into public.expenses (category_id, amount, created_by) values (1, 50000, $1)', [ids.account]));
    const upd = await asUser(ids.account, () => db.query(`update public.items set labour_fee = 1 where code = 'R-0003'`));
    expect(upd.affectedRows).toBe(0);
    await expect(asUser(ids.account, () => db.query(`insert into public.items (code, category_id) values ('R-9999', 1)`)))
      .rejects.toThrow(/row-level security/);
  });

  it('account cannot pretend another user set the gold price', async () => {
    await expect(asUser(ids.account, () => db.query('insert into public.gold_prices (price_per_kyat, set_by) values (5, $1)', [ids.admin])))
      .rejects.toThrow(/row-level security/);
  });

  it('only admin can change roles; last admin is protected', async () => {
    const upd = await asUser(ids.account, () => db.query(`update public.profiles set role = 'admin' where id = $1`, [ids.account]));
    expect(upd.affectedRows).toBe(0);
    await expect(asUser(ids.admin, () => db.query(`update public.profiles set role = 'sales' where id = $1`, [ids.admin])))
      .rejects.toThrow(/LAST_ADMIN/);
  });

  it('users created without an app_metadata role start inactive with no access', async () => {
    const uid = await createUser('stranger@example.com', null);
    const p = await one<{ active: boolean }>('select active from public.profiles where id = $1', [uid]);
    expect(p.active).toBe(false);
    const n = await asUser(uid, () => one<{ n: number }>('select count(*)::int as n from public.items'));
    expect(n.n).toBe(0);
  });

  it('anonymous users cannot read anything', async () => {
    await db.exec('set role anon');
    try {
      await expect(db.query('select * from public.items limit 1')).rejects.toThrow(/permission denied/);
    } finally {
      await db.exec('reset role');
    }
  });

  it('dashboard is admin only and sums correctly', async () => {
    await expect(asUser(ids.account, () => db.query(`select public.dashboard_summary(current_date - 1, current_date + 1)`)))
      .rejects.toThrow(/FORBIDDEN/);
    const d = await asUser(ids.admin, () => one<{ s: Record<string, number> }>(
      `select public.dashboard_summary(current_date - 1, current_date + 1) as s`));
    expect(Number(d.s.sales_count)).toBe(0); // the only sale was voided
    expect(Number(d.s.expense_total)).toBe(50000);
    expect(Number(d.s.stock_count)).toBe(221);
  });
});

describe('gold rates', () => {
  it('uses A for the sale and preserves G, gold value and genuine labour for reprints', async () => {
    const item = await itemId('R-0001');
    const setRate = (rate: string, price: number) => asUser(ids.account, () => db.query(
      'insert into public.gold_prices(rate, price_per_kyat) values ($1, $2)', [rate, price]));
    await expect(setRate('X', 123)).rejects.toThrow(/check constraint/);
    await setRate('A', 100);
    await setRate('G', 80);
    await db.query(`update public.items set weight_kyat=1, weight_pae=0, weight_yway=0, wastage_kyat=0,
      wastage_pae=0, wastage_yway=0, purity=16, labour_fee=5 where id=$1`, [item]);
    expect(await one('select public.current_gold_price()::int as price')).toEqual({ price: 100 });
    const sell = (g: number, total: number) => asUser(ids.sales, () => one(
      'select * from public.create_sale($1::uuid[], p_expected_total => $2, p_expected_government_price => $3)',
      [[item], total, g]));
    await expect(sell(79, 105)).rejects.toThrow(/PRICE_CHANGED/);
    await expect(sell(80, 85)).rejects.toThrow(/PRICE_CHANGED/);
    const sale = await sell(80, 105);
    await setRate('G', 95);
    await setRate('A', 120);
    const history = await asUser(ids.account, () => one(`
      select s.government_price_per_kyat::int, s.gold_price_per_kyat::int, s.total::int,
        si.government_gold_amount::int, si.labour_fee::int, si.line_price::int
        from public.sales s join public.sale_items si on si.sale_id = s.id where s.id = $1`, [sale.id]));
    expect(history).toEqual({ government_price_per_kyat: 80, gold_price_per_kyat: 100,
      total: 105, government_gold_amount: 80, labour_fee: 5, line_price: 105 });
  });
});

describe('cart labour', () => {
  it('validates sale-only labour, reprices before discount and tax, and preserves the inventory fees', async () => {
    const a = await itemId('R-0002');
    const b = await itemId('R-0003');
    await db.exec(`
      insert into public.gold_prices(rate, price_per_kyat) values ('A', 100), ('G', 80);
      update public.settings set tax_percent = 5;
      update public.items set weight_kyat=1, weight_pae=0, weight_yway=0, wastage_kyat=0,
        wastage_pae=0, wastage_yway=0, purity=16, labour_fee=10 where code in ('R-0002','R-0003');
    `);
    const sell = (fees: Record<string, unknown>, total = 231) => asUser(ids.sales, () => one(
      `select id, subtotal::int, discount::int, tax::int, total::int from public.create_sale(
        $1::uuid[], p_labour_fees => $2::jsonb, p_discount => 5, p_expected_total => $3,
        p_expected_government_price => 80)`, [[a, b], JSON.stringify(fees), total]));
    for (const invalid of [{ [a]: -1, [b]: 26 }, { [a]: 25 }, { [a]: 1.5, [b]: 23.5 }, { [a]: 25, [b]: null }]) {
      await expect(sell(invalid)).rejects.toThrow(/BAD_LABOUR/);
    }
    await expect(sell({ [a]: 0, [b]: 25 }, 230)).rejects.toThrow(/PRICE_CHANGED/);
    const sale = await sell({ [a]: 0, [b]: 25 });
    expect(sale).toMatchObject({ subtotal: 225, discount: 5, tax: 11, total: 231 });
    expect((await db.query(`select si.labour_fee::int, si.line_price::int, si.government_gold_amount::int,
      i.labour_fee::int as inventory_labour from public.sale_items si join public.items i on i.id=si.item_id
      where si.sale_id=$1 order by si.code`, [sale.id])).rows).toEqual([
      { labour_fee: 0, line_price: 100, government_gold_amount: 80, inventory_labour: 10 },
      { labour_fee: 25, line_price: 125, government_gold_amount: 80, inventory_labour: 10 },
    ]);
  });
});
