import { describe, expect, it } from 'vitest';
import { BitArray, Code128Reader } from '@zxing/library';
import { readFileSync } from 'node:fs';
import { read } from 'xlsx';
import { parseInventoryWorkbook } from '@/features/inventory/excelParser';
import { code128BSymbols, code128Pattern, encodeCode128B } from './code128';

function checksum(value: string): number {
  let sum = 104;
  for (let i = 0; i < value.length; i++) sum += (i + 1) * (value.charCodeAt(i) - 32);
  return sum % 103;
}

describe('Code 128 set B', () => {
  it('round-trips every inventory label through the camera decoder', () => {
    const workbook = read(readFileSync(new URL('../../Ref/SPG Inventory .xlsx', import.meta.url)));
    const reader = new Code128Reader();
    const { items } = parseInventoryWorkbook(workbook);
    expect(items).toHaveLength(221);
    for (const { code } of items) {
      const bits = encodeCode128B(code)!;
      const row = new BitArray(bits.length + 20);
      for (let i = 0; i < bits.length; i++) if (bits[i] === '1') row.set(i + 10);
      expect(reader.decodeRow(0, row).getText()).toBe(code);
    }
  });

  it('uses the standard start, stop, and first symbol', () => {
    expect(code128Pattern(0)).toBe('11011001100');
    expect(code128Pattern(104)).toBe('11010010000');
    expect(code128Pattern(106)).toBe('1100011101011');
    expect(code128Pattern(106)).toHaveLength(13);
  });

  it('encodes A as start B, data, checksum 34, stop', () => {
    expect(checksum('A')).toBe(34);
    expect(code128BSymbols('A')).toEqual([104, 33, 34, 106]);
    const bits = encodeCode128B('A');
    expect(bits).toBe([104, 33, 34, 106].map(code128Pattern).join(''));
    expect(bits?.startsWith('11010010000')).toBe(true);
    expect(bits?.endsWith('1100011101011')).toBe(true);
  });

  it('encodes an item code, including the hyphen', () => {
    const symbols = code128BSymbols('B-0001');
    expect(symbols?.[0]).toBe(104);
    expect(symbols?.at(-1)).toBe(106);
    expect(symbols?.at(-2)).toBe(checksum('B-0001'));
    expect(encodeCode128B('HC-0001')).toHaveLength(11 * 9 + 13);
  });

  it('rejects values a scanner could not type back as the code', () => {
    expect(encodeCode128B('')).toBeNull();
    expect(encodeCode128B('ကုတ်')).toBeNull();
  });
});
