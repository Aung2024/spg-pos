import { useTranslation } from 'react-i18next';
import { monthStart, yangonToday } from '@/lib/format';
import { Button, Input } from './ui';

export interface Range { from: string; to: string }

export function lastMonthRange(): Range {
  const first = monthStart();
  const d = new Date(first + 'T00:00:00Z');
  d.setUTCDate(0); // last day of previous month
  const to = d.toISOString().slice(0, 10);
  return { from: to.slice(0, 8) + '01', to };
}

export function DateRange({ value, onChange }: { value: Range; onChange: (r: Range) => void }) {
  const { t } = useTranslation();
  const today = yangonToday();
  const presets: { label: string; r: Range }[] = [
    { label: t('common.today'), r: { from: today, to: today } },
    { label: t('common.thisMonth'), r: { from: monthStart(today), to: today } },
    { label: t('common.lastMonth'), r: lastMonthRange() },
  ];
  return (
    <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
      <div className="flex flex-wrap gap-2">
        {presets.map((p) => (
          <Button key={p.label} size="sm" variant={value.from === p.r.from && value.to === p.r.to ? 'primary' : 'secondary'} onClick={() => onChange(p.r)}>{p.label}</Button>
        ))}
      </div>
      <div className="flex min-w-0 items-center gap-2">
        <Input type="date" className="min-w-0 flex-1 py-1 sm:!w-36 sm:flex-none" value={value.from} max={value.to} onChange={(e) => e.target.value && onChange({ ...value, from: e.target.value })} />
        <span className="shrink-0 text-slate-400">–</span>
        <Input type="date" className="min-w-0 flex-1 py-1 sm:!w-36 sm:flex-none" value={value.to} min={value.from} onChange={(e) => e.target.value && onChange({ ...value, to: e.target.value })} />
      </div>
    </div>
  );
}
