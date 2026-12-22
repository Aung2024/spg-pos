/**
 * Gold pricing — a faithful port of the formula in `SPG Inventory.xlsx` (column O):
 *
 *   ROUND(( weight + wastage ) * goldPrice * purity/16, 0) + labour
 *
 * where weight = kyat + pae/16 + yway/128, or grams / gramsPerKyat when no K/P/Y is entered.
 *
 * The SQL function `public.item_price` (supabase/migrations) is the authoritative copy used
 * at checkout; keep the two in sync. Both are tested against the Excel cached values.
 */

export const PAE_PER_KYAT = 16;
export const YWAY_PER_KYAT = 128;
export const YWAY_PER_PAE = 8;
export const DEFAULT_GRAMS_PER_KYAT = 16.329325;
export const DEFAULT_PURITY = 15;

export interface PricedFields {
  purity: number | null;
  weight_kyat: number | null;
  weight_pae: number | null;
  weight_yway: number | null;
  weight_grams: number | null;
  wastage_kyat: number | null;
  wastage_pae: number | null;
  wastage_yway: number | null;
  labour_fee: number | null;
}

export interface KPY {
  kyat: number;
  pae: number;
  yway: number;
}

const n = (v: number | null | undefined) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

export function kpyToKyat(kyat?: number | null, pae?: number | null, yway?: number | null): number {
  return n(kyat) + n(pae) / PAE_PER_KYAT + n(yway) / YWAY_PER_KYAT;
}

/** Item gold weight in kyat. K/P/Y wins when any part is > 0, otherwise grams are converted. */
export function weightKyat(item: PricedFields, gramsPerKyat: number): number {
  if (n(item.weight_kyat) + n(item.weight_pae) + n(item.weight_yway) > 0) {
    return kpyToKyat(item.weight_kyat, item.weight_pae, item.weight_yway);
  }
  return gramsPerKyat > 0 ? n(item.weight_grams) / gramsPerKyat : 0;
}

export function wastageKyat(item: PricedFields): number {
  return kpyToKyat(item.wastage_kyat, item.wastage_pae, item.wastage_yway);
}

/** ပေါင်းချိန် — weight + wastage, in kyat. */
export function totalWeightKyat(item: PricedFields, gramsPerKyat: number): number {
  return weightKyat(item, gramsPerKyat) + wastageKyat(item);
}

/** Excel ROUND(x, 0): half away from zero. The epsilon absorbs binary float noise (e.g. 2.4999999). */
export function excelRound(x: number): number {
  const r = Math.round(Math.abs(x) + 1e-7);
  return x < 0 ? -r : r;
}

/** Final selling price in MMK, or null when purity is missing (Excel shows blank). */
export function itemPrice(item: PricedFields, goldPricePerKyat: number, gramsPerKyat: number): number | null {
  if (item.purity == null || item.purity === 0) return null;
  const gold = totalWeightKyat(item, gramsPerKyat) * goldPricePerKyat * (item.purity / PAE_PER_KYAT);
  return excelRound(gold) + n(item.labour_fee);
}

// Labour is recorded separately from both the reference value and the price difference.
export function governmentGoldAmount(item: PricedFields, rate: number | null, gpk: number): number | null {
  if (rate == null) return null;
  return itemPrice({ ...item, labour_fee: 0 }, rate, gpk);
}

/** Allocate a sale-only fee in whole MMK. Preserve the inventory fee proportions,
 * or share evenly when no item has a fee. Cumulative rounding keeps the sum exact. */
export function withCartLabour<T extends { labour_fee: number }>(items: T[], fee: number): T[] {
  const original = items.reduce((sum, item) => sum + item.labour_fee, 0);
  if (fee === original || !items.length) return items;
  const denominator = BigInt(original || items.length);
  let weight = 0n;
  let allocated = 0;
  return items.map((item) => {
    weight += BigInt(original ? item.labour_fee : 1);
    const cumulative = Number((BigInt(fee) * weight + denominator / 2n) / denominator);
    const labour_fee = cumulative - allocated;
    allocated = cumulative;
    return { ...item, labour_fee };
  });
}

/** Split a kyat amount into ကျပ် / ပဲ / ရွေး (yway rounded to 2 decimals). */
export function kyatToKPY(totalKyat: number): KPY {
  let totalYway = Math.round(totalKyat * YWAY_PER_KYAT * 100) / 100;
  const kyat = Math.floor(totalYway / YWAY_PER_KYAT + 1e-9);
  totalYway -= kyat * YWAY_PER_KYAT;
  const pae = Math.floor(totalYway / YWAY_PER_PAE + 1e-9);
  const yway = Math.round((totalYway - pae * YWAY_PER_PAE) * 100) / 100;
  return { kyat, pae, yway };
}

export function kyatToGrams(kyat: number, gramsPerKyat: number): number {
  return kyat * gramsPerKyat;
}

export function gramsToKyat(grams: number, gramsPerKyat: number): number {
  return gramsPerKyat > 0 ? grams / gramsPerKyat : 0;
}
