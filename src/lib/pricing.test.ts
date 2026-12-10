import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { read } from 'xlsx';
import { parseInventoryWorkbook } from '@/features/inventory/excelParser.ts';
import { itemPrice, kyatToKPY, kpyToKyat, totalWeightKyat, DEFAULT_GRAMS_PER_KYAT } from './pricing';

const wb = read(readFileSync(new URL('../../Ref/SPG Inventory .xlsx', import.meta.url)));
const parsed = parseInventoryWorkbook(wb);

describe('Excel workbook parsing', () => {
  it('reads all 221 items and the price sheet', () => {
    expect(parsed.items).toHaveLength(221);
    expect(parsed.goldPricePerKyat).toBe(10180000);
    expect(parsed.gramsPerKyat).toBeCloseTo(16.329325, 6);
    expect(parsed.warnings).toEqual([]);
  });

  it('maps HC- codes to the HC category', () => {
    expect(parsed.items.find((i) => i.code === 'HC-0001')?.prefix).toBe('HC');
  });
});

describe('itemPrice matches Excel', () => {
  it('R-0001 → 1,439,019', () => {
    const r = parsed.items.find((i) => i.code === 'R-0001')!;
    expect(itemPrice(r, 10180000, DEFAULT_GRAMS_PER_KYAT)).toBe(1439019);
  });

  it.each(parsed.items.map((i) => [i.code, i] as const))('%s', (_code, item) => {
    expect(itemPrice(item, parsed.goldPricePerKyat!, parsed.gramsPerKyat!)).toBe(item.excelPrice);
  });

  it('uses grams when no K/P/Y weight is entered', () => {
    const item = { purity: 16, weight_kyat: null, weight_pae: null, weight_yway: null, weight_grams: 16.329325,
      wastage_kyat: null, wastage_pae: null, wastage_yway: null, labour_fee: 5000 };
    expect(itemPrice(item, 1_000_000, 16.329325)).toBe(1_005_000);
  });

  it('returns null when purity is missing', () => {
    const item = { purity: null, weight_kyat: 1, weight_pae: 0, weight_yway: 0, weight_grams: null,
      wastage_kyat: 0, wastage_pae: 0, wastage_yway: 0, labour_fee: 0 };
    expect(itemPrice(item, 1_000_000, 16.329325)).toBeNull();
  });
});

describe('K/P/Y conversion', () => {
  it('round-trips', () => {
    expect(kyatToKPY(kpyToKyat(1, 2, 3.5))).toEqual({ kyat: 1, pae: 2, yway: 3.5 });
    expect(kyatToKPY(kpyToKyat(0, 15, 7.9))).toEqual({ kyat: 0, pae: 15, yway: 7.9 });
  });

  it('total weight = weight + wastage', () => {
    const item = { purity: 15, weight_kyat: 0, weight_pae: 1, weight_yway: 7.3, weight_grams: null,
      wastage_kyat: 0, wastage_pae: 0, wastage_yway: 4, labour_fee: 0 };
    expect(kyatToKPY(totalWeightKyat(item, DEFAULT_GRAMS_PER_KYAT))).toEqual({ kyat: 0, pae: 2, yway: 3.3 });
  });
});
