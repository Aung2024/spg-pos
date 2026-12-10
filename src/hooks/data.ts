import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect } from 'react';
import { isDemo } from '@/demo/mode';
import { getDemoStore } from '@/demo/store';
import { itemPrice, totalWeightKyat, weightKyat, DEFAULT_GRAMS_PER_KYAT, type PricedFields } from '@/lib/pricing';
import { fetchAll, supabase, unwrap } from '@/lib/supabase';
import type { Category, ExpenseCategory, GoldPrice, Item, Profile, Settings } from '@/lib/types';

export const qk = {
  gold: ['gold-price'] as const,
  goldHistory: ['gold-price', 'history'] as const,
  settings: ['settings'] as const,
  categories: ['categories'] as const,
  items: ['items'] as const,
  expenseCategories: ['expense-categories'] as const,
  profiles: ['profiles'] as const,
};

export function useGoldPrice() {
  return useQuery({
    queryKey: qk.gold,
    queryFn: async () => {
      if (isDemo()) return getDemoStore().goldPrices[0] ?? null;
      return unwrap(await supabase.from('gold_prices').select('*, setter:profiles(full_name)').order('id', { ascending: false }).limit(1).maybeSingle()) as GoldPrice | null;
    },
    staleTime: 60_000,
  });
}

export function useGoldPriceHistory(enabled = true) {
  return useQuery({
    queryKey: qk.goldHistory,
    enabled,
    queryFn: async () => {
      if (isDemo()) return getDemoStore().goldPrices;
      return unwrap(await supabase.from('gold_prices').select('*, setter:profiles(full_name)').order('id', { ascending: false }).limit(30)) as GoldPrice[];
    },
  });
}

/** Mount once (in the layout): pushes new gold prices to every open screen instantly. */
export function useGoldPriceRealtime(enabled: boolean) {
  const qc = useQueryClient();
  useEffect(() => {
    if (!enabled || isDemo()) return;
    const channel = supabase
      .channel('gold-prices')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'gold_prices' }, () => {
        void qc.invalidateQueries({ queryKey: qk.gold });
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [enabled, qc]);
}

export function useSettings() {
  return useQuery({
    queryKey: qk.settings,
    queryFn: async () => {
      if (isDemo()) return getDemoStore().settings;
      return unwrap(await supabase.from('settings').select('*').single()) as Settings;
    },
    staleTime: 5 * 60_000,
  });
}

export function useCategories() {
  return useQuery({
    queryKey: qk.categories,
    queryFn: async () => {
      if (isDemo()) return getDemoStore().categories;
      return unwrap(await supabase.from('categories').select('*').order('sort')) as Category[];
    },
    staleTime: 10 * 60_000,
  });
}

export function useExpenseCategories() {
  return useQuery({
    queryKey: qk.expenseCategories,
    queryFn: async () => {
      if (isDemo()) return getDemoStore().expenseCategories;
      return unwrap(await supabase.from('expense_categories').select('*').order('sort').order('id')) as ExpenseCategory[];
    },
    staleTime: 10 * 60_000,
  });
}

export function useProfiles(enabled = true) {
  return useQuery({
    queryKey: qk.profiles,
    enabled,
    queryFn: async () => {
      if (isDemo()) return getDemoStore().profiles;
      return unwrap(await supabase.from('profiles').select('*').order('created_at')) as Profile[];
    },
  });
}

/** All items visible to the user (sales role: in-stock only, enforced by RLS). */
export function useItems() {
  return useQuery({
    queryKey: qk.items,
    queryFn: async () => {
      if (isDemo()) return [...getDemoStore().items].sort((a, b) => a.code.localeCompare(b.code));
      return fetchAll<Item>((from, to) => supabase.from('items').select('*').order('code').range(from, to));
    },
    staleTime: 30_000,
  });
}

/** Live pricing from the current gold price + settings. Display only; checkout reprices on the server. */
export function usePricing() {
  const gold = useGoldPrice();
  const settings = useSettings();
  const goldPrice = gold.data?.price_per_kyat ?? null;
  const gpk = settings.data?.grams_per_kyat ?? DEFAULT_GRAMS_PER_KYAT;
  const priceOf = useCallback(
    (item: PricedFields) => (goldPrice == null ? null : itemPrice(item, Number(goldPrice), Number(gpk))),
    [goldPrice, gpk],
  );
  const totalWeightOf = useCallback((item: PricedFields) => totalWeightKyat(item, Number(gpk)), [gpk]);
  const weightOf = useCallback((item: PricedFields) => weightKyat(item, Number(gpk)), [gpk]);
  return { goldPrice: goldPrice == null ? null : Number(goldPrice), gpk: Number(gpk), priceOf, totalWeightOf, weightOf, ready: gold.isSuccess && settings.isSuccess };
}
