import { useQuery } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { DateRange, type Range } from '@/components/DateRange';
import { Card, ErrorBox, Loading, PageHeader } from '@/components/ui';
import { useGoldPrice } from '@/hooks/data';
import i18n from '@/lib/i18n';
import { formatDate, formatKPY, formatMMK, formatNumber, monthStart, yangonToday } from '@/lib/format';
import { supabase, unwrap } from '@/lib/supabase';

interface Summary {
  sales_total: number;
  sales_count: number;
  items_sold: number;
  discount_total: number;
  expense_total: number;
  sales_by_day: { day: string; total: number; count: number }[];
  sales_by_category: { category_my: string; category_en: string; count: number; total: number }[];
  expenses_by_category: { name_my: string; name_en: string; total: number }[];
  stock_count: number;
  stock_value: number;
  stock_weight_kyat: number;
}

export function DashboardPage() {
  const { t } = useTranslation();
  const [range, setRange] = useState<Range>({ from: monthStart(), to: yangonToday() });
  const gold = useGoldPrice();
  const q = useQuery({
    // Stock value depends on the gold price, so refetch when it changes.
    queryKey: ['dashboard', range, gold.data?.id],
    queryFn: async () => unwrap(await supabase.rpc('dashboard_summary', { p_from: range.from, p_to: range.to })) as Summary,
  });
  const en = i18n.language === 'en';

  return (
    <div>
      <PageHeader title={t('dashboard.title')}>
        <DateRange value={range} onChange={setRange} />
      </PageHeader>
      {q.isLoading ? <Loading /> : q.error ? <ErrorBox error={q.error} onRetry={() => q.refetch()} /> : q.data && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label={t('dashboard.salesTotal')} value={formatMMK(q.data.sales_total)} accent />
            <Stat label={t('dashboard.salesCount')} value={formatNumber(q.data.sales_count)} sub={`${t('dashboard.itemsSold')}: ${formatNumber(q.data.items_sold)}`} />
            <Stat label={t('dashboard.expenses')} value={formatMMK(q.data.expense_total)} />
            <Stat label={t('dashboard.net')} value={formatMMK(Number(q.data.sales_total) - Number(q.data.expense_total))}
              sub={q.data.discount_total ? `${t('dashboard.discounts')}: ${formatMMK(q.data.discount_total)}` : undefined} />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Stat label={t('dashboard.stock')} value={t('inventory.itemsCount', { count: Number(q.data.stock_count) })} />
            <Stat label={t('dashboard.stockValue')} value={formatMMK(q.data.stock_value)} />
            <Stat label={t('dashboard.stockWeight')} value={formatKPY(Number(q.data.stock_weight_kyat))} />
          </div>

          <Card title={t('dashboard.salesByDay')}>
            <Bars rows={q.data.sales_by_day.map((d) => ({ label: formatDate(d.day), value: Number(d.total), note: `${d.count}` }))} />
          </Card>
          <div className="grid gap-4 lg:grid-cols-2">
            <Card title={t('dashboard.salesByCategory')}>
              <Bars rows={q.data.sales_by_category.map((c) => ({ label: en ? c.category_en : c.category_my, value: Number(c.total), note: `${c.count}` }))} />
            </Card>
            <Card title={t('dashboard.expensesByCategory')}>
              <Bars rows={q.data.expenses_by_category.map((c) => ({ label: en ? c.name_en : c.name_my, value: Number(c.total) }))} color="bg-slate-400" />
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}

function Stat({ label, value, sub, accent }: { label: string; value: ReactNode; sub?: string; accent?: boolean }) {
  return (
    <div className={accent ? 'min-w-0 rounded-xl bg-navy-800 p-3 text-white shadow-sm sm:p-4' : 'min-w-0 rounded-xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4'}>
      <div className={accent ? 'text-xs text-navy-100' : 'text-xs text-slate-500'}>{label}</div>
      <div className={accent ? 'mt-1 break-words text-lg font-bold leading-tight text-gold-300 tabular sm:text-xl' : 'mt-1 break-words text-lg font-bold leading-tight text-navy-900 tabular sm:text-xl'}>{value}</div>
      {sub && <div className={accent ? 'text-xs text-navy-200' : 'text-xs text-slate-500'}>{sub}</div>}
    </div>
  );
}

function Bars({ rows, color = 'bg-gold-500' }: { rows: { label: string; value: number; note?: string }[]; color?: string }) {
  const { t } = useTranslation();
  const max = Math.max(1, ...rows.map((r) => r.value));
  if (!rows.length) return <p className="p-6 text-center text-sm text-slate-500">{t('common.empty')}</p>;
  return (
    <ul className="space-y-2 p-4 text-sm">
      {rows.map((r) => (
        <li key={r.label} className="space-y-1">
          <div className="flex items-baseline justify-between gap-3">
            <span className="min-w-0 truncate text-slate-600">{r.label}</span>
            <span className="shrink-0 text-right font-semibold tabular">
              {formatMMK(r.value)}{r.note && <span className="ml-1 text-xs font-normal text-slate-400">({r.note})</span>}
            </span>
          </div>
          <div className="h-2 rounded-full bg-slate-100"><div className={`h-2 rounded-full ${color}`} style={{ width: `${(r.value / max) * 100}%` }} /></div>
        </li>
      ))}
    </ul>
  );
}
