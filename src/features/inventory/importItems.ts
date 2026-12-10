import type { SupabaseClient } from '@supabase/supabase-js';
import type { ParsedItem } from './excelParser.ts';

export interface ImportResult {
  upserted: number;
  errors: string[];
}

/**
 * Upserts parsed workbook rows into `items`, keyed by code. Status is never touched,
 * so re-importing the workbook does not resurrect sold items.
 * Used by the admin import dialog and scripts/import-excel.ts.
 */
export async function importItems(client: SupabaseClient, items: ParsedItem[]): Promise<ImportResult> {
  const errors: string[] = [];
  const { data: cats, error: catErr } = await client.from('categories').select('id, prefix');
  if (catErr) return { upserted: 0, errors: [catErr.message] };
  const catByPrefix = new Map((cats ?? []).map((c: { id: number; prefix: string }) => [c.prefix, c.id]));

  const rows = [];
  for (const it of items) {
    const category_id = catByPrefix.get(it.prefix);
    if (!category_id) {
      errors.push(`${it.code}: no category with prefix ${it.prefix}`);
      continue;
    }
    rows.push({
      code: it.code,
      category_id,
      name: it.name,
      purity: it.purity ?? 15,
      weight_kyat: it.weight_kyat,
      weight_pae: it.weight_pae,
      weight_yway: it.weight_yway,
      weight_grams: it.weight_grams,
      wastage_kyat: it.wastage_kyat,
      wastage_pae: it.wastage_pae,
      wastage_yway: it.wastage_yway,
      labour_fee: Math.round(it.labour_fee ?? 0),
    });
  }

  let upserted = 0;
  for (let i = 0; i < rows.length; i += 500) {
    const chunk = rows.slice(i, i + 500);
    const { error } = await client.from('items').upsert(chunk, { onConflict: 'code' });
    if (error) errors.push(`rows ${i + 1}-${i + chunk.length}: ${error.message}`);
    else upserted += chunk.length;
  }
  return { upserted, errors };
}
