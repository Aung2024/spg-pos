import i18n from './i18n';
import { kyatToKPY, type KPY } from './pricing';

const numberFmt = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

export function formatMMK(v: number | null | undefined, withUnit = true): string {
  if (v == null || !Number.isFinite(Number(v))) return '—';
  const s = numberFmt.format(Number(v));
  return withUnit ? `${s} ${i18n.t('unit.mmk')}` : s;
}

export function formatNumber(v: number | null | undefined, maxDecimals = 2): string {
  if (v == null || !Number.isFinite(Number(v))) return '';
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: maxDecimals }).format(Number(v));
}

export function formatKPYParts({ kyat, pae, yway }: KPY, t = i18n.t.bind(i18n)): string {
  const parts: string[] = [];
  if (kyat) parts.push(`${kyat} ${t('unit.kyat')}`);
  if (pae) parts.push(`${pae} ${t('unit.pae')}`);
  if (yway || parts.length === 0) parts.push(`${formatNumber(yway)} ${t('unit.yway')}`);
  return parts.join(' ');
}

/** "1 ကျပ် 2 ပဲ 3.5 ရွေး" for a weight in kyat. */
export function formatKPY(kyat: number | null | undefined, t = i18n.t.bind(i18n)): string {
  if (kyat == null || !Number.isFinite(Number(kyat))) return '—';
  return formatKPYParts(kyatToKPY(Number(kyat)), t);
}

export function formatGrams(g: number | null | undefined): string {
  if (g == null || !Number.isFinite(Number(g))) return '—';
  return `${formatNumber(g, 3)} g`;
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString(i18n.language === 'my' ? 'my-MM' : 'en-GB', {
    year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

export function formatDate(isoDate: string): string {
  const d = isoDate.length === 10 ? new Date(isoDate + 'T00:00:00') : new Date(isoDate);
  return d.toLocaleDateString(i18n.language === 'my' ? 'my-MM' : 'en-GB', { year: 'numeric', month: 'short', day: 'numeric' });
}

/** Today's date in Myanmar time as YYYY-MM-DD. */
export function yangonToday(offsetDays = 0): string {
  const d = new Date(Date.now() + offsetDays * 86400000);
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Yangon' }).format(d);
}

export function monthStart(date = yangonToday()): string {
  return date.slice(0, 8) + '01';
}

/** Yangon-local date range → UTC ISO bounds for timestamptz filters. */
export function yangonDayBounds(from: string, to: string): [string, string] {
  const start = new Date(`${from}T00:00:00+06:30`).toISOString();
  const end = new Date(new Date(`${to}T00:00:00+06:30`).getTime() + 86400000).toISOString();
  return [start, end];
}

export function catName(c: { name_my: string; name_en: string } | undefined | null): string {
  if (!c) return '';
  return i18n.language === 'en' ? c.name_en : c.name_my;
}
