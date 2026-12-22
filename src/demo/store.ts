import sample from './sample-items.json';
import { governmentGoldAmount, itemPrice, totalWeightKyat } from '@/lib/pricing';
import type {
  Category, Expense, ExpenseCategory, GoldPrice, GoldRate, Item, Profile, Sale, SaleItem, Settings,
} from '@/lib/types';

const CATEGORIES: Category[] = [
  { id: 1, prefix: 'N', name_my: 'ဆွဲကြိုး', name_en: 'Necklace', sort: 1 },
  { id: 2, prefix: 'HC', name_my: 'ဟန်းချိန်း', name_en: 'Hand Chain', sort: 2 },
  { id: 3, prefix: 'B', name_my: 'လက်ကောက်', name_en: 'Bracelet', sort: 3 },
  { id: 4, prefix: 'R', name_my: 'လက်စွပ်', name_en: 'Ring', sort: 4 },
  { id: 5, prefix: 'P', name_my: 'ဆွဲသီး', name_en: 'Pendant', sort: 5 },
  { id: 6, prefix: 'E', name_my: 'နားဆွဲ', name_en: 'Earring', sort: 6 },
];

const EXPENSE_CATS: ExpenseCategory[] = [
  { id: 1, name_my: 'ဆိုင်ခန်းငှားခ', name_en: 'Shop rent', active: true, sort: 1 },
  { id: 2, name_my: 'ဝန်ထမ်းလစာ', name_en: 'Staff salary', active: true, sort: 2 },
  { id: 3, name_my: 'လျှပ်စစ်မီတာခ', name_en: 'Electricity', active: true, sort: 3 },
  { id: 4, name_my: 'ဖုန်း / အင်တာနက်', name_en: 'Phone / Internet', active: true, sort: 4 },
  { id: 5, name_my: 'ရွှေ / ပစ္စည်းဝယ်ယူ', name_en: 'Stock purchase', active: true, sort: 5 },
  { id: 11, name_my: 'အထွေထွေ', name_en: 'Other', active: true, sort: 11 },
];

const ADMIN: Profile = {
  id: 'demo-admin',
  full_name: 'Demo Admin',
  username: 'admin',
  role: 'admin',
  active: true,
  created_at: new Date().toISOString(),
};

const ACCOUNT: Profile = {
  id: 'demo-account',
  full_name: 'Demo Account',
  username: 'account',
  role: 'account',
  active: true,
  created_at: new Date().toISOString(),
};

const SALES: Profile = {
  id: 'demo-sales',
  full_name: 'Demo Sales',
  username: 'sales',
  role: 'sales',
  active: true,
  created_at: new Date().toISOString(),
};

function seedItems(): Item[] {
  const catByPrefix = new Map(CATEGORIES.map((c) => [c.prefix, c]));
  const now = new Date().toISOString();
  return sample.items.map((row, idx) => {
    const cat = catByPrefix.get(row.prefix)!;
    return {
      id: `demo-item-${idx + 1}`,
      code: row.code,
      category_id: cat.id,
      name: row.name,
      purity: row.purity ?? 15,
      weight_kyat: row.weight_kyat,
      weight_pae: row.weight_pae,
      weight_yway: row.weight_yway,
      weight_grams: row.weight_grams,
      wastage_kyat: row.wastage_kyat,
      wastage_pae: row.wastage_pae,
      wastage_yway: row.wastage_yway,
      labour_fee: row.labour_fee ?? 0,
      status: 'in_stock' as const,
      notes: null,
      created_at: now,
      updated_at: now,
    };
  });
}

export interface DemoStore {
  profile: Profile;
  profiles: Profile[];
  settings: Settings;
  goldPrices: GoldPrice[];
  categories: Category[];
  expenseCategories: ExpenseCategory[];
  items: Item[];
  sales: Sale[];
  expenses: Expense[];
  voucherSeq: number;
}

function createStore(role: Profile['role'] = 'admin'): DemoStore {
  const profile = role === 'account' ? ACCOUNT : role === 'sales' ? SALES : ADMIN;
  return {
    profile,
    profiles: [ADMIN, ACCOUNT, SALES],
    settings: {
      grams_per_kyat: sample.gramsPerKyat,
      tax_percent: 0,
      shop_name: 'ရွှေပင်ကြီး',
      shop_subtitle: 'စိန်ရွှေရတနာဆိုင်',
      shop_address: 'အမှတ် (၂၃၄)၊ သုဓမ္မာလမ်း၊ (ည)ရပ်ကွက်၊ မြောက်ဥက္ကလာပမြို့နယ်၊ ရန်ကုန်မြို့။',
      shop_phone: '09 773 2222 81',
      shop_tagline: 'စိန်ရွှေရတနာများ နေ့စဉ်နေ့တိုင်း အလုံးအရင်းနဲ့ ဝင်ပါစေ...',
      voucher_terms: 'ဈေးချင်းတူ အထည်မပျက် ပြန်သွင်းပြန်လဲပါက အလျော့တွက်သာ လျော့ပါမည်။\nအပြင်ထည်ပစ္စည်းများကို ဆိုင်ထည်ပစ္စည်းများဖြင့် ပေါက်ဈေးအတိုင်း လဲလှယ်ပေးပါသည်။',
      voucher_footer: 'ရွှေပင်ကြီး ဆိုင်များအားလုံးတွင် ပိတ်ရက်မရှိ စနစ်တူဖြင့် ပြုလုပ်ရောင်းချလဲလှယ်နိုင်ပါသည်။',
    },
    goldPrices: [{
      id: 1,
      rate: 'A',
      price_per_kyat: sample.goldPricePerKyat,
      note: 'Demo seed from Excel',
      set_by: ADMIN.id,
      created_at: new Date().toISOString(),
      setter: { full_name: ADMIN.full_name },
    }],
    categories: CATEGORIES,
    expenseCategories: EXPENSE_CATS,
    items: seedItems(),
    sales: [],
    expenses: [{
      id: 'demo-exp-1',
      expense_date: new Date().toISOString().slice(0, 10),
      category_id: 3,
      amount: 85_000,
      description: 'လျှပ်စစ်မီတာခ (demo)',
      receipt_path: null,
      created_by: ACCOUNT.id,
      created_at: new Date().toISOString(),
      creator: { full_name: ACCOUNT.full_name },
    }],
    voucherSeq: 1,
  };
}

let store: DemoStore | null = null;

export function getDemoStore(): DemoStore {
  if (!store) store = createStore();
  return store;
}

export function resetDemoStore(role: Profile['role'] = 'admin'): DemoStore {
  store = createStore(role);
  return store;
}

export function demoDeleteItem(id: string): void {
  const s = getDemoStore();
  const onVoucher = s.sales.some((sale) => (sale.sale_items ?? []).some((line) => line.item_id === id));
  if (onVoucher) throw new Error('sale_items_item_id_fkey');
  const next = s.items.filter((i) => i.id !== id);
  if (next.length === s.items.length) throw new Error('NOT_FOUND');
  s.items = next;
}

export function demoCurrentGold(rate: GoldRate = 'A'): number {
  return getDemoStore().goldPrices.find((g) => g.rate === rate)?.price_per_kyat ?? 0;
}

export function demoCreateSale(input: {
  itemIds: string[];
  labourFees?: Record<string, number>;
  customer: { name: string; phone: string; address: string };
  discount: number;
  payment: Sale['payment_method'];
  note: string | null;
  expectedTotal: number;
  expectedGovernmentPrice: number | null;
}): Sale {
  const s = getDemoStore();
  const gold = demoCurrentGold();
  const government = demoCurrentGold('G');
  if (!gold || !government) throw new Error('NO_GOLD_PRICE');
  if (government !== input.expectedGovernmentPrice) throw new Error('PRICE_CHANGED');
  const gpk = Number(s.settings.grams_per_kyat);
  const taxPct = Number(s.settings.tax_percent);
  const stock = s.items.filter((i) => input.itemIds.includes(i.id) && i.status === 'in_stock');
  if (stock.length !== input.itemIds.length) throw new Error('ITEM_NOT_AVAILABLE');
  const items = stock.map((i) => ({ ...i, labour_fee: input.labourFees?.[i.id] ?? i.labour_fee }));

  const subtotal = items.reduce((sum, i) => sum + (itemPrice(i, gold, gpk) ?? 0), 0);
  const discount = Math.min(Math.max(input.discount, 0), subtotal);
  const tax = Math.round(((subtotal - discount) * taxPct) / 100);
  const total = subtotal - discount + tax;
  if (input.expectedTotal !== total) throw new Error('PRICE_CHANGED');

  const today = new Date();
  const yymmdd = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Yangon' }).format(today).replace(/-/g, '').slice(2);
  const voucher_no = `SPG-${yymmdd}-${String(s.voucherSeq++).padStart(5, '0')}`;
  const id = `demo-sale-${Date.now()}`;
  const sale_items: SaleItem[] = items.map((i, idx) => {
    const cat = s.categories.find((c) => c.id === i.category_id)!;
    return {
      id: idx + 1,
      sale_id: id,
      item_id: i.id,
      code: i.code,
      name: i.name,
      category_id: i.category_id,
      category_my: cat.name_my,
      category_en: cat.name_en,
      purity: i.purity,
      weight_kyat: i.weight_kyat,
      weight_pae: i.weight_pae,
      weight_yway: i.weight_yway,
      weight_grams: i.weight_grams,
      wastage_kyat: i.wastage_kyat,
      wastage_pae: i.wastage_pae,
      wastage_yway: i.wastage_yway,
      labour_fee: i.labour_fee,
      total_weight_kyat: totalWeightKyat(i, gpk),
      line_price: itemPrice(i, gold, gpk) ?? 0,
      government_gold_amount: governmentGoldAmount(i, government, gpk),
    };
  });

  const sale: Sale = {
    id,
    voucher_no,
    customer_name: input.customer.name || null,
    customer_phone: input.customer.phone || null,
    customer_address: input.customer.address || null,
    government_price_per_kyat: government,
    gold_price_per_kyat: gold,
    grams_per_kyat: gpk,
    subtotal,
    discount,
    tax,
    total,
    payment_method: input.payment,
    note: input.note,
    status: 'completed',
    void_reason: null,
    voided_at: null,
    sold_by: s.profile.id,
    created_at: new Date().toISOString(),
    seller: { full_name: s.profile.full_name },
    sale_items,
  };

  for (const i of stock) i.status = 'sold';
  s.sales.unshift(sale);
  return sale;
}

export function demoVoidSale(saleId: string, reason: string): Sale {
  const s = getDemoStore();
  const sale = s.sales.find((x) => x.id === saleId);
  if (!sale || sale.status !== 'completed') throw new Error('NOT_FOUND');
  sale.status = 'void';
  sale.void_reason = reason;
  sale.voided_at = new Date().toISOString();
  for (const si of sale.sale_items ?? []) {
    const item = s.items.find((i) => i.id === si.item_id);
    if (item && item.status === 'sold') item.status = 'in_stock';
  }
  return sale;
}

export function demoDashboard(from: string, to: string) {
  const s = getDemoStore();
  const gold = demoCurrentGold();
  const gpk = Number(s.settings.grams_per_kyat);
  const sales = s.sales.filter((sale) => {
    if (sale.status !== 'completed') return false;
    const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Yangon' }).format(new Date(sale.created_at));
    return day >= from && day <= to;
  });
  const saleItems = sales.flatMap((sale) => sale.sale_items ?? []);
  const expenses = s.expenses.filter((e) => e.expense_date >= from && e.expense_date <= to);
  const inStock = s.items.filter((i) => i.status === 'in_stock');

  const byDay = new Map<string, { day: string; total: number; count: number }>();
  for (const sale of sales) {
    const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Yangon' }).format(new Date(sale.created_at));
    const row = byDay.get(day) ?? { day, total: 0, count: 0 };
    row.total += sale.total;
    row.count += 1;
    byDay.set(day, row);
  }

  const byCat = new Map<string, { category_my: string; category_en: string; count: number; total: number }>();
  for (const si of saleItems) {
    const key = si.category_en;
    const row = byCat.get(key) ?? { category_my: si.category_my, category_en: si.category_en, count: 0, total: 0 };
    row.count += 1;
    row.total += si.line_price;
    byCat.set(key, row);
  }

  const expByCat = new Map<number, { name_my: string; name_en: string; total: number }>();
  for (const e of expenses) {
    const cat = s.expenseCategories.find((c) => c.id === e.category_id)!;
    const row = expByCat.get(e.category_id) ?? { name_my: cat.name_my, name_en: cat.name_en, total: 0 };
    row.total += e.amount;
    expByCat.set(e.category_id, row);
  }

  return {
    sales_total: sales.reduce((n, x) => n + x.total, 0),
    sales_count: sales.length,
    items_sold: saleItems.length,
    discount_total: sales.reduce((n, x) => n + x.discount, 0),
    expense_total: expenses.reduce((n, x) => n + x.amount, 0),
    sales_by_day: [...byDay.values()].sort((a, b) => a.day.localeCompare(b.day)),
    sales_by_category: [...byCat.values()].sort((a, b) => b.total - a.total),
    expenses_by_category: [...expByCat.values()].sort((a, b) => b.total - a.total),
    stock_count: inStock.length,
    stock_value: inStock.reduce((n, i) => n + (itemPrice(i, gold, gpk) ?? 0), 0),
    stock_weight_kyat: inStock.reduce((n, i) => n + totalWeightKyat(i, gpk), 0),
  };
}
