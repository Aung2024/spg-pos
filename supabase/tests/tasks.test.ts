import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, expect, it } from 'vitest';

const db = new PGlite();
const users: Record<string, string> = {};
async function as(role: string, sql: string, args: unknown[] = []) {
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [users[role]]);
  await db.exec('set role authenticated');
  try { return (await db.query(sql, args)).rows; }
  finally { await db.exec('reset role'); }
}

beforeAll(async () => {
  for (const path of ['./supabase-stub.sql', '../migrations/20261207000001_init.sql', '../migrations/20261222000001_tasks.sql']) {
    await db.exec(readFileSync(new URL(path, import.meta.url), 'utf8'));
  }
  for (const role of ['admin', 'sales', 'account', 'inactive']) {
    const result = await db.query<{id: string}>('insert into auth.users(email,raw_app_meta_data) values ($1,$2) returning id',
      [role + '@test.example', JSON.stringify({ role })]);
    users[role] = result.rows[0].id;
  }
}, 30000);
afterAll(() => db.close());

it('shares tasks with active staff, limits assignees to status and lets the creator manage the task', async () => {
  const [task] = await as('sales', "insert into tasks(title,assignee_id,due_date) values ('Check stock',$1,'2027-01-02') returning id, created_by, status", [users.account]);
  expect(task).toMatchObject({ created_by: users.sales, status: 'todo' });
  expect(await as('inactive', 'select * from tasks')).toEqual([]);
  expect(await as('account', "update tasks set status='doing' returning status, due_date::text")).toEqual([{status:'doing', due_date:'2027-01-02'}]);
  await expect(as('account', "update tasks set title='Changed'")).rejects.toThrow(/FORBIDDEN/);
  expect(await as('account', 'delete from tasks returning id')).toEqual([]);
  await as('sales', "update tasks set assignee_id=null, title='Recount'");
  expect(await as('account', "update tasks set status='done' returning id")).toEqual([]);
  expect(await as('admin', "update tasks set status='done' returning title")).toEqual([{title:'Recount'}]);
  expect(await as('sales', 'delete from tasks returning id')).toHaveLength(1);
});

it('rejects invalid titles, statuses, inactive users and spoofed authors', async () => {
  await expect(as('sales', "insert into tasks(title) values ('  ')")).rejects.toThrow(/check constraint/);
  await expect(as('sales', "insert into tasks(title,status) values ('Test','unknown')")).rejects.toThrow(/check constraint/);
  await expect(as('sales', "insert into tasks(title,assignee_id) values ('Test',$1)", [users.inactive])).rejects.toThrow(/INACTIVE_ASSIGNEE/);
  await expect(as('inactive', "insert into tasks(title) values ('Test')")).rejects.toThrow(/row-level security/);
  await expect(as('sales', "insert into tasks(title,created_by) values ('Test',$1)", [users.admin])).rejects.toThrow(/permission denied/);
});
