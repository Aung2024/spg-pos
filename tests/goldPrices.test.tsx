// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import { useGoldPrice } from '@/hooks/data';

vi.mock('@/demo/mode', () => ({ isDemo: () => false }));
vi.hoisted(() => Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: jsdom.window.localStorage }));

function Prices() {
  const actual = useGoldPrice('A');
  const reference = useGoldPrice('G');
  if (actual.error || reference.error) return (actual.error ?? reference.error)?.message;
  if (!actual.isSuccess || !reference.isSuccess) return 'Loading';
  return JSON.stringify([actual.data?.price_per_kyat, reference.data?.price_per_kyat, reference.needsMigration]);
}

afterEach(() => vi.unstubAllGlobals());

async function renderPrices(rows: { rate?: string; price_per_kyat: number }[], legacy: boolean) {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('fetch', async (url: string) => {
    const params = new URL(url).searchParams;
    const rate = params.get('rate')?.slice(3);
    if (legacy && (rate || params.get('select') === 'rate')) {
      return Response.json({ code: '42703', message: 'column gold_prices.rate does not exist' }, { status: 400 });
    }
    return Response.json(rows.filter((row) => !rate || row.rate === rate).slice(0, Number(params.get('limit'))));
  });
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const node = document.createElement('div');
  const root = createRoot(node);
  try {
    await act(async () => root.render(<QueryClientProvider client={qc}><Prices /></QueryClientProvider>));
    await act(async () => {
      await vi.waitFor(() => expect(qc.isFetching()).toBe(0));
      // React Query schedules observer notifications on the next timer tick.
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    return node.textContent;
  } finally {
    act(() => root.unmount());
    qc.clear();
  }
}

it('displays legacy price history as A only and flags the missing migration', async () => {
  expect(await renderPrices([{ price_per_kyat: 7500000 }], true)).toBe('[7500000,null,true]');
});

it('distinguishes an empty legacy table from a migrated one with no prices yet', async () => {
  expect(await renderPrices([], true)).toBe('[null,null,true]');
  expect(await renderPrices([], false)).toBe('[null,null,false]');
});

it('keeps the latest A and G separate even after consecutive G updates', async () => {
  expect(await renderPrices([
    { rate: 'G', price_per_kyat: 7000000 },
    { rate: 'G', price_per_kyat: 6900000 },
    { rate: 'A', price_per_kyat: 7500000 },
  ], false)).toBe('[7500000,7000000,false]');
});
