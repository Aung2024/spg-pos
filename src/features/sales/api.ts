import { isDemo } from '@/demo/mode';
import { getDemoStore } from '@/demo/store';
import { supabase, unwrap } from '@/lib/supabase';
import type { Sale } from '@/lib/types';

export const SALE_SELECT = '*, seller:profiles!sales_sold_by_fkey(full_name), sale_items(*)';

export async function fetchSale(id: string): Promise<Sale> {
  if (isDemo()) {
    const sale = getDemoStore().sales.find((s) => s.id === id);
    if (!sale) throw new Error('NOT_FOUND');
    return structuredClone(sale);
  }
  const sale = unwrap(await supabase.from('sales').select(SALE_SELECT).eq('id', id).single()) as Sale;
  sale.sale_items?.sort((a, b) => a.id - b.id);
  return sale;
}
