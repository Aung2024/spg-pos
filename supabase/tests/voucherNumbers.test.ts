import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, expect, it } from 'vitest';

const db = new PGlite();
const users: Record<string, string> = {};
const draft = '00000000-0000-4000-8000-000000000001';
const other = '00000000-0000-4000-8000-000000000002';

async function as(role: string, sql: string, args: unknown[] = []) {
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [users[role]]);
  await db.exec('set role authenticated');
  try { return (await db.query<Record<string, unknown>>(sql, args)).rows[0]; }
  finally { await db.exec('reset role'); }
}

beforeAll(async () => {
  for (const path of ['./supabase-stub.sql', '../migrations/20261207000001_init.sql',
    '../migrations/20261220000003_gold_rates.sql', '../migrations/20261223000001_voucher_numbers.sql']) {
    await db.exec(readFileSync(new URL(path, import.meta.url), 'utf8'));
  }
  for (const role of ['admin','sales','account','inactive']) {
    const result = await db.query<{ id: string }>('insert into auth.users(email, raw_app_meta_data) values ($1,$2) returning id',
      [role + '@example.test', JSON.stringify({ role })]);
    users[role] = result.rows[0].id;
  }
  await db.exec(`
    insert into gold_prices(rate,price_per_kyat) values ('A',100),('G',80);
    insert into items(code, category_id, name, purity, weight_kyat, labour_fee)
    select 'E-0001', id, 'Earring', 16, 1, 5 from categories where prefix='E';
  `);
}, 30000);
afterAll(() => db.close());

const reserve = (role: string, id: string) => as(role, 'select public.reserve_voucher_number($1) as number', [id]);

it('restricts drafts to cashiers and prevents direct access to reservations', async () => {
  for (const role of ['account', 'inactive']) await expect(reserve(role, draft)).rejects.toThrow(/FORBIDDEN/);
  await expect(as('sales','select * from voucher_reservations')).rejects.toThrow(/permission denied/);
});

it('reserves once, survives a price change, isolates cashiers and checks out exactly once', async () => {
  const first = await reserve('sales', draft);
  expect(first.number).toMatch(/^SPG-\d{6}-00001$/);
  expect(await reserve('sales', draft)).toEqual(first);
  expect((await reserve('admin', other)).number).toMatch(/-00002$/);
  expect((await db.query('select * from sales')).rows).toHaveLength(0);
  const item = (await db.query<{ id: string }>('select id from items')).rows[0].id;
  const checkout = (role: string, price: number) => as(role, `select id,voucher_no,total::int from
    public.create_reserved_sale($1,$2::uuid[],p_expected_total => $3,p_expected_government_price => 80)`,
    [draft,[item],price]);
  await expect(checkout('admin',105)).rejects.toThrow(/INVALID_DRAFT/);
  await expect(checkout('sales',85)).rejects.toThrow(/PRICE_CHANGED/);
  const sale = await checkout('sales',105);
  expect(sale).toMatchObject({ voucher_no: first.number, total: 105 });
  expect(await checkout('sales',105)).toEqual(sale);
  expect((await db.query('select * from sales')).rows).toHaveLength(1);
  expect((await db.query('select government_gold_amount::int as g, (line_price-labour_fee)::int as a from sale_items')).rows)
    .toEqual([{g:80,a:100}]);
});
