// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { AuthProvider } from '@/auth/AuthProvider';
import { enterDemo, exitDemo } from '@/demo/mode';
import { resetDemoStore } from '@/demo/store';
import { TasksPage } from '@/features/tasks/TasksPage';
import { setLanguage } from '@/lib/i18n';

vi.hoisted(() => Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: jsdom.window.localStorage }));

const button = (label: string) => [...document.querySelectorAll('button')].find((b) => b.textContent === label)!;
const click = (element: HTMLElement) => act(() => element.click());
const column = (name: string) => document.querySelector(`section[aria-label="${name}"]`)!;
function change(selector: string, value: string) {
  const field = document.querySelector(selector)!;
  act(() => {
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field), 'value')!.set!.call(field, value);
    field.dispatchEvent(new Event(field.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
  });
}

it('creates an assigned task, filters by owner, moves it, changes its deadline and deletes it', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  enterDemo();
  resetDemoStore();
  setLanguage('en');
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const root = createRoot(document.body.appendChild(document.createElement('div')));
  async function settle() {
    await act(async () => {
      await vi.waitFor(() => expect(qc.isFetching() + qc.isMutating()).toBe(0));
      await new Promise((resolve) => setTimeout(resolve, 5));
    });
  }
  try {
    await act(async () => root.render(<QueryClientProvider client={qc}><AuthProvider><TasksPage /></AuthProvider></QueryClientProvider>));
    await settle();
    click(button('Add task'));
    expect(button('Save').disabled).toBe(true);
    change('form input:not([type])', 'Check stock');
    change('form select', 'demo-sales');
    change('form input[type=date]', '2020-01-01');
    click(button('Save'));
    await settle();
    expect(column('To do').textContent).toContain('Demo Sales');
    expect(column('To do').textContent).toContain('Overdue');
    click(button('My tasks'));
    expect(document.body.textContent).not.toContain('Check stock');
    click(button('All tasks'));
    change('article select', 'doing');
    await settle();
    expect(column('In progress').textContent).toContain('Check stock');
    click(document.querySelector('button[aria-label="Edit Check stock"]')!);
    change('form input[type=date]', '2099-07-11');
    change('form select', 'demo-admin');
    click(button('Save'));
    await settle();
    click(button('My tasks'));
    expect(column('In progress').textContent).toContain('2099');
    change('article select', 'done');
    await settle();
    expect(column('Done').textContent).toContain('Check stock');
    expect(document.body.textContent).not.toContain('Overdue');
    click(document.querySelector('button[aria-label="Edit Check stock"]')!);
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    click(button('Delete'));
    await settle();
    expect(document.querySelector('article')).toBeNull();
  } finally {
    act(() => root.unmount());
    qc.clear();
    document.body.replaceChildren();
    exitDemo();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  }
});
