/**
 * One-off import of the shop's inventory workbook into Supabase.
 *
 *   npm run import-excel                         # imports Ref/SPG Inventory .xlsx
 *   npm run import-excel -- path/to/file.xlsx --dry-run
 *
 * Needs VITE_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env (service role bypasses RLS —
 * keep it on this machine only). Also sets grams-per-kyat and, if it differs, the gold price
 * from the workbook's Price sheet, then checks every price against Excel's own result.
 */
import { readFileSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';
import { read } from 'xlsx';
import { parseInventoryWorkbook } from '../src/features/inventory/excelParser.ts';
import { importItems } from '../src/features/inventory/importItems.ts';

try {
  process.loadEnvFile('.env');
} catch {
  /* env may come from the shell */
}

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const file = args.find((a) => !a.startsWith('--')) ?? 'Ref/SPG Inventory .xlsx';

const parsed = parseInventoryWorkbook(read(readFileSync(file)));
console.log(`Parsed ${parsed.items.length} items from ${file}`);
console.log(`Price sheet: gold ${parsed.goldPricePerKyat} / kyat, ${parsed.gramsPerKyat} g / kyat`);
parsed.warnings.forEach((w) => console.warn('  ! ' + w));
if (dryRun) process.exit(0);

const url = process.env.VITE_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error('Set VITE_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env');
  process.exit(1);
}
const sb = createClient(url, key, { auth: { persistSession: false } });

if (parsed.gramsPerKyat) {
  const { error } = await sb.from('settings').update({ grams_per_kyat: parsed.gramsPerKyat }).eq('id', true);
  if (error) throw error;
}
if (parsed.goldPricePerKyat) {
  const { data: cur } = await sb.rpc('current_gold_price');
  if (Number(cur) !== parsed.goldPricePerKyat) {
    const { error } = await sb.from('gold_prices').insert({ price_per_kyat: parsed.goldPricePerKyat, note: 'Imported from Excel' });
    if (error) throw error;
    console.log(`Gold price set to ${parsed.goldPricePerKyat}`);
  }
}

const res = await importItems(sb, parsed.items);
console.log(`Upserted ${res.upserted} items`);
res.errors.forEach((e) => console.error('  x ' + e));

// Verify against Excel's cached prices (only meaningful when the gold price matches the sheet).
const { data: cur } = await sb.rpc('current_gold_price');
if (Number(cur) === parsed.goldPricePerKyat) {
  const { data, error } = await sb.from('items_priced').select('code, current_price').range(0, 9999);
  if (error) throw error;
  const byCode = new Map((data ?? []).map((r: { code: string; current_price: number }) => [r.code, Number(r.current_price)]));
  const bad = parsed.items.filter((i) => i.excelPrice != null && byCode.get(i.code) !== i.excelPrice);
  if (bad.length) bad.forEach((i) => console.error(`  price mismatch ${i.code}: db=${byCode.get(i.code)} excel=${i.excelPrice}`));
  else console.log(`All ${parsed.items.length} prices match Excel ✔`);
}
process.exit(res.errors.length ? 1 : 0);
