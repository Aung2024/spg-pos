import type { PricedFields } from './pricing';

export type Role = 'admin' | 'account' | 'sales';
export type ItemStatus = 'in_stock' | 'sold' | 'removed';
export type PaymentMethod = 'cash' | 'kbzpay' | 'wavepay' | 'ayapay' | 'bank';
export const PAYMENT_METHODS: PaymentMethod[] = ['cash', 'kbzpay', 'wavepay', 'ayapay', 'bank'];

export interface Profile {
  id: string;
  full_name: string;
  username: string | null;
  role: Role;
  active: boolean;
  created_at: string;
}

export interface Settings {
  grams_per_kyat: number;
  tax_percent: number;
  shop_name: string;
  shop_subtitle: string;
  shop_address: string;
  shop_phone: string;
  shop_tagline: string;
  voucher_terms: string;
  voucher_footer: string;
}

export const GOLD_RATES = ['A', 'G'] as const;
export type GoldRate = typeof GOLD_RATES[number];

export interface GoldPrice {
  rate: GoldRate;
  id: number;
  price_per_kyat: number;
  note: string | null;
  set_by: string | null;
  created_at: string;
  setter?: { full_name: string } | null;
}

export interface Category {
  id: number;
  prefix: string;
  name_my: string;
  name_en: string;
  sort: number;
}

export interface Item extends PricedFields {
  id: string;
  code: string;
  category_id: number;
  name: string;
  purity: number;
  labour_fee: number;
  status: ItemStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface SaleItem extends PricedFields {
  id: number;
  sale_id: string;
  item_id: string;
  code: string;
  name: string;
  category_id: number;
  category_my: string;
  category_en: string;
  purity: number;
  labour_fee: number;
  total_weight_kyat: number;
  line_price: number;
  government_gold_amount: number | null;
}

export interface Sale {
  id: string;
  voucher_no: string;
  customer_name: string | null;
  customer_phone: string | null;
  customer_address: string | null;
  government_price_per_kyat: number | null;
  gold_price_per_kyat: number;
  grams_per_kyat: number;
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  payment_method: PaymentMethod;
  note: string | null;
  status: 'completed' | 'void';
  void_reason: string | null;
  voided_at: string | null;
  sold_by: string;
  created_at: string;
  seller?: { full_name: string } | null;
  sale_items?: SaleItem[];
}

export interface ExpenseCategory {
  id: number;
  name_my: string;
  name_en: string;
  active: boolean;
  sort: number;
}

export interface Expense {
  id: string;
  expense_date: string;
  category_id: number;
  amount: number;
  description: string | null;
  receipt_path: string | null;
  created_by: string;
  created_at: string;
  creator?: { full_name: string } | null;
}
