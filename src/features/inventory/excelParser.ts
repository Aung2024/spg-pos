import type { WorkBook } from 'xlsx';
import { utils } from 'xlsx';

/**
 * Parses the shop's inventory workbook layout (one sheet per category, data from row 4):
 *   A စဥ် | B ကုတ် | C ပဲရည် | D category (formula) | E name | F-H weight K/P/Y | I grams
 *   J-L wastage K/P/Y | M လက်ခ | N ပေါင်းချိန် | O တန်ဖိုး (formula)
 * plus the `Price` sheet (B1 gold price per kyat, B2 grams per kyat).
 * Shared by the in-app importer and scripts/import-excel.ts.
 */

export interface ParsedItem {
  sheet: string;
  row: number;
  code: string;
  prefix: string;
  name: string;
  purity: number | null;
  weight_kyat: number | null;
  weight_pae: number | null;
  weight_yway: number | null;
  weight_grams: number | null;
  wastage_kyat: number | null;
  wastage_pae: number | null;
  wastage_yway: number | null;
  labour_fee: number | null;
  /** Price as last calculated by Excel — used only to verify our formula. */
  excelPrice: number | null;
}

export interface ParsedWorkbook {
  items: ParsedItem[];
  goldPricePerKyat: number | null;
  gramsPerKyat: number | null;
  warnings: string[];
}

const SKIP_SHEETS = new Set(['code', 'price']);

/** Excel looks categories up by the code's first letter (H → HC-…). */
const LETTER_TO_PREFIX: Record<string, string> = { N: 'N', E: 'E', H: 'HC', B: 'B', P: 'P', R: 'R' };

/** Category prefix for a code: "HC-0001" → HC, "H0001" → HC (Excel's first-letter rule), "X-1" → X. */
export function prefixForCode(code: string): string | null {
  const c = code.trim().toUpperCase();
  const head = c.split('-')[0];
  if (Object.values(LETTER_TO_PREFIX).includes(head)) return head;
  const byLetter = LETTER_TO_PREFIX[c.charAt(0)];
  if (byLetter) return byLetter;
  return c.includes('-') && /^[A-Z]{1,3}$/.test(head) ? head : null;
}

function num(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null;
  const x = typeof v === 'number' ? v : Number(String(v).replace(/,/g, '').trim());
  return Number.isFinite(x) ? x : null;
}

function str(v: unknown): string {
  return v === null || v === undefined ? '' : String(v).trim();
}

export function parseInventoryWorkbook(wb: WorkBook): ParsedWorkbook {
  const items: ParsedItem[] = [];
  const warnings: string[] = [];
  const seen = new Map<string, string>();

  for (const sheetName of wb.SheetNames) {
    if (SKIP_SHEETS.has(sheetName.trim().toLowerCase())) continue;
    const rows = utils.sheet_to_json<unknown[]>(wb.Sheets[sheetName], { header: 1, raw: true, defval: null });
    for (let i = 3; i < rows.length; i++) {
      const r = rows[i] ?? [];
      const code = str(r[1]).toUpperCase();
      const name = str(r[4]);
      if (!code && !name) continue;
      const where = `${sheetName.trim()} row ${i + 1}`;
      if (!code) {
        warnings.push(`${where}: item "${name}" has no code — skipped`);
        continue;
      }
      const prefix = prefixForCode(code);
      if (!prefix) {
        warnings.push(`${where}: unknown code prefix in "${code}" — skipped`);
        continue;
      }
      if (seen.has(code)) {
        warnings.push(`${where}: duplicate code ${code} (also in ${seen.get(code)}) — skipped`);
        continue;
      }
      seen.set(code, where);
      if (!name) warnings.push(`${where}: ${code} has no name`);
      items.push({
        sheet: sheetName.trim(),
        row: i + 1,
        code,
        prefix,
        name,
        purity: num(r[2]),
        weight_kyat: num(r[5]),
        weight_pae: num(r[6]),
        weight_yway: num(r[7]),
        weight_grams: num(r[8]),
        wastage_kyat: num(r[9]),
        wastage_pae: num(r[10]),
        wastage_yway: num(r[11]),
        labour_fee: num(r[12]),
        excelPrice: num(r[14]),
      });
    }
  }

  let goldPricePerKyat: number | null = null;
  let gramsPerKyat: number | null = null;
  const priceSheetName = wb.SheetNames.find((s) => s.trim().toLowerCase() === 'price');
  if (priceSheetName) {
    const ps = wb.Sheets[priceSheetName];
    goldPricePerKyat = num(ps['B1']?.v);
    gramsPerKyat = num(ps['B2']?.v);
  }

  return { items, goldPricePerKyat, gramsPerKyat, warnings };
}
