const KEY = 'spg-demo-mode';

/** Local UI preview without Supabase. Writes stay in memory until the tab reloads. */
export function isDemo(): boolean {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

export function enterDemo(): void {
  localStorage.setItem(KEY, '1');
}

export function exitDemo(): void {
  localStorage.removeItem(KEY);
}
