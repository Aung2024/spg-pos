// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AuthProvider } from '@/auth/AuthProvider';
import { ToastProvider } from '@/components/ui';
import { enterDemo, exitDemo } from '@/demo/mode';
import { getDemoStore, resetDemoStore } from '@/demo/store';
import { PosPage } from '@/features/pos/PosPage';
import { SalesPage } from '@/features/sales/SalesPage';
import { setLanguage } from '@/lib/i18n';

// Node 25 also supplies a localStorage global. Use the DOM's storage for this suite.
vi.hoisted(() => Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: jsdom.window.localStorage }));

let root: Root;
let qc: QueryClient;
const scanField = () => document.querySelector<HTMLInputElement>('input[placeholder]')!;
const cart = () => document.querySelector('section')!;
const button = (text: string) => [...document.querySelectorAll('button')].find((b) => b.textContent?.includes(text))!;

beforeEach(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  enterDemo();
  resetDemoStore();
  setLanguage('en');
  qc = new QueryClient();
  document.body.appendChild(document.createElement('div')).id = 'print-root';
  root = createRoot(document.body.appendChild(document.createElement('div')));
  await act(async () => root.render(<QueryClientProvider client={qc}><AuthProvider>
    <ToastProvider><PosPage /></ToastProvider>
  </AuthProvider></QueryClientProvider>));
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)); });
  expect(scanField()).toBeTruthy();
});

afterEach(() => {
  act(() => root.unmount());
  qc.clear();
  exitDemo();
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

// A keyboard scanner sends a burst of keystrokes followed by its configured suffix.
function scan(code: string, suffix = 'Enter') {
  for (const key of [...code, suffix].filter(Boolean)) {
    const target = document.activeElement!;
    act(() => {
      const typed = target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
      if (typed && key.length === 1 && target instanceof HTMLInputElement) {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(target, target.value + key);
        target.dispatchEvent(new Event('input', { bubbles: true }));
      }
    });
  }
}

it('adds the scanned item after a category button takes focus', () => {
  button('All (').focus();
  scan('N-0001');
  expect(cart().textContent).toContain('N-0001');
});

it.each([['N-0001', 'Enter'], ['N-0001', 'Tab'], ['n-0001', 'Enter']])('scans %s with %s in the search field', (code, suffix) => {
  scanField().focus();
  scan(code, suffix);
  expect(cart().textContent).toContain('N-0001');
  expect(scanField().value).toBe('');
});

it('keeps scans out of the cart while editing a customer field', () => {
  const name = cart().querySelector('input')!;
  name.focus();
  scan('N-0001');
  expect(name.value).toBe('N-0001');
  expect(cart().textContent).toContain('Cart (0)');
});

it('accepts scanners without a suffix and prevents duplicate lines', async () => {
  document.body.querySelector('button')!.focus();
  scan('N-0001', '');
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 180)); });
  expect(cart().textContent).toContain('Cart (1)');
  scan('N-0001');
  expect(cart().textContent).toContain('Cart (1)');
});

it('shows the cart labour fee on previews, printed vouchers and Sales reprints, keeping other details internal', async () => {
  const store = getDemoStore();
  store.goldPrices.unshift({ ...store.goldPrices[0], id: 2, rate: 'G', price_per_kyat: 8000000 });
  await act(async () => { await qc.invalidateQueries({ queryKey: ['gold-price'] }); });
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)); });
  scanField().focus();
  scan('N-0001');
  const preview = () => document.querySelectorAll('section')[1].textContent!;
  const print = () => document.getElementById('print-root')!.textContent!;
  const checkVoucher = (text: string) => {
    expect(text).toContain('N-0001');
    expect(text).toContain('8,000,000');
    expect(text).toContain('လက်ခ');
    expect(text).toContain('25,000');
    expect(text).toContain('1,925,294');
    for (const internal of ['10,180,000', '1,494,141', '407,153', '1,926,294', '1,000', 'Discount', 'TAX', 'ရွှေဈေးကွာခြားချက်']) {
      expect(text).not.toContain(internal);
    }
  };
  cart().querySelector('input')!.focus();
  scan('Aye', '');
  const labour = cart().querySelector<HTMLInputElement>('input[aria-label="Labour fee"]')!;
  expect(labour.value).toBe('0');
  labour.focus();
  labour.select();
  scan('25000', '');
  cart().querySelector<HTMLInputElement>('input[aria-label="Discount"]')!.focus();
  scan('1000', '');
  expect(preview()).toContain('Aye');
  checkVoucher(preview());
  act(() => button('Complete sale').click());
  await act(async () => button('Confirm').click());
  expect(store.sales[0]).toMatchObject({
    gold_price_per_kyat: 10180000, government_price_per_kyat: 8000000,
    total: 1925294, discount: 1000, customer_name: 'Aye',
    sale_items: [{ labour_fee: 25000, line_price: 1926294 }],
  });
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)); });
  checkVoucher(document.querySelector('[role="dialog"]')!.textContent!);
  checkVoucher(print());

  await act(async () => root.render(<QueryClientProvider client={qc}><AuthProvider>
    <ToastProvider><SalesPage /></ToastProvider>
  </AuthProvider></QueryClientProvider>));
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)); });
  await act(async () => button(store.sales[0].voucher_no).click());
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)); });
  const details = document.querySelector('details')!;
  expect(details.open).toBe(false);
  act(() => details.querySelector('summary')!.click());
  expect(details.open).toBe(true);
  for (const amount of ['10,180,000', '1,494,141', '407,153', '1,926,294', '1,000']) {
    expect(details.textContent).toContain(amount);
  }
  checkVoucher(print());
});

it('replaces existing labour once, splits it across the cart and clears it for the next sale', () => {
  const items = getDemoStore().items;
  const first = items.find((item) => item.code === 'N-0001')!;
  const second = items.find((item) => item.code === 'N-0002')!;
  first.labour_fee = 10000;
  second.labour_fee = 20000;
  scanField().focus();
  scan(first.code);
  scan(second.code);
  const labour = cart().querySelector<HTMLInputElement>('input[aria-label="Labour fee"]')!;
  expect(labour.value).toBe('30000');
  const change = (value: string) => act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(labour, value);
    labour.dispatchEvent(new Event('input', { bubbles: true }));
  });
  change('25,000');
  expect(cart().textContent).toContain('8,333');
  expect(cart().textContent).toContain('16,667');
  expect(document.querySelectorAll('section')[1].textContent).toContain('25,000');
  change('0');
  expect(cart().textContent).toContain('1,901,294');
  expect(first.labour_fee).toBe(10000);
  act(() => button('Clear cart').click());
  scan(first.code);
  expect(labour.value).toBe('10000');
});

it('does not silently substitute A when the government price is missing', () => {
  scanField().focus();
  scan('N-0001');
  expect(button('Complete sale').disabled).toBe(true);
  expect(cart().textContent).toContain('Set both A and G');
  expect(document.querySelectorAll('section')[1].textContent).not.toContain('10,180,000');
});
