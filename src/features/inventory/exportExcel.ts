import { utils, writeFile } from 'xlsx';
import { itemPrice, totalWeightKyat } from '@/lib/pricing';
import type { Category, Item } from '@/lib/types';

/**
 * Exports items in the same column layout as the original workbook (one sheet per category,
 * headers on rows 2–3, data from row 4) with computed prices, plus a Price sheet.
 */
export function exportInventory(items: Item[], categories: Category[], goldPrice: number, gramsPerKyat: number) {
  const wb = utils.book_new();
  const header1 = ['စဥ်', 'ကုတ်', 'ပဲရည်', 'ပစ္စည်းအမျိုးအစား', 'ပစ္စည်းအမည်', 'အလေးချိန်', '', '', '', 'အလျော့ တွက်', '', '', 'လက်ခ', 'ပေါင်းချိန် (ကျပ်)', 'တန်ဖိုး', 'အခြေအနေ'];
  const header2 = ['', '', '', '', '', 'ကျပ်', 'ပဲ', 'ရွေး', 'ဂရမ်', 'ကျပ်', 'ပဲ', 'ရွေး', '', '', '', ''];
  const status = { in_stock: 'လက်ကျန်', sold: 'ရောင်းပြီး', removed: 'ဖယ်ရှား' } as const;

  for (const cat of categories) {
    const rows = items.filter((i) => i.category_id === cat.id);
    if (!rows.length) continue;
    const data = rows.map((i, idx) => [
      idx + 1, i.code, i.purity, cat.name_my, i.name,
      i.weight_kyat, i.weight_pae, i.weight_yway, i.weight_grams,
      i.wastage_kyat, i.wastage_pae, i.wastage_yway, i.labour_fee || null,
      Math.round(totalWeightKyat(i, gramsPerKyat) * 10000) / 10000,
      itemPrice(i, goldPrice, gramsPerKyat), status[i.status],
    ]);
    const ws = utils.aoa_to_sheet([[`${cat.name_en} Inventory`], header1, header2, ...data]);
    ws['!cols'] = [{ wch: 5 }, { wch: 10 }, { wch: 6 }, { wch: 14 }, { wch: 24 }, ...Array(7).fill({ wch: 6 }), { wch: 10 }, { wch: 10 }, { wch: 12 }, { wch: 10 }];
    utils.book_append_sheet(wb, ws, `${cat.name_en} Inventory`.slice(0, 31));
  }
  utils.book_append_sheet(wb, utils.aoa_to_sheet([['လက်ရှိရွှေဈေး ၁ ကျပ်သား နှုန်း', goldPrice], ['1 ကျပ်သား ဂရမ်', gramsPerKyat]]), 'Price');
  utils.book_append_sheet(wb, utils.aoa_to_sheet([['အက္ခရာ', 'ပစ္စည်းအမျိုးအစား'], ...categories.map((c) => [c.prefix, c.name_my])]), 'Code');
  const stamp = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Yangon' }).format(new Date());
  writeFile(wb, `SPG Inventory ${stamp}.xlsx`);
}
