import { createClient } from '@supabase/supabase-js';

function envValue(name: string): string | undefined {
  const raw = import.meta.env[name] as string | undefined;
  const value = raw?.trim();
  return value || undefined;
}

/** Project root only. A pasted Data API URL (/rest/v1) makes every auth call an invalid path. */
function supabaseUrl(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  return raw.replace(/\/+$/, '').replace(/\/rest\/v1$/i, '');
}

const url = supabaseUrl(envValue('VITE_SUPABASE_URL'));
const anonKey = envValue('VITE_SUPABASE_ANON_KEY');

export const supabaseConfigured = Boolean(url && anonKey);

export const supabase = createClient(url ?? 'http://localhost:54321', anonKey ?? 'missing-key', {
  auth: { persistSession: true, autoRefreshToken: true },
});

/** Throws on error so TanStack Query can surface it. */
export function unwrap<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

/** PostgREST caps responses at 1000 rows — page through everything. */
export async function fetchAll<T>(
  build: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
  pageSize = 1000,
): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += pageSize) {
    const page = unwrap(await build(from, from + pageSize - 1)) ?? [];
    out.push(...page);
    if (page.length < pageSize) return out;
  }
}
