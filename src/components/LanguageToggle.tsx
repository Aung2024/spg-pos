import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';
import { setLanguage, type Lang } from '@/lib/i18n';

export function LanguageToggle({ dark = false }: { dark?: boolean }) {
  const { i18n } = useTranslation();
  const opts: { v: Lang; label: string }[] = [{ v: 'my', label: 'မြန်မာ' }, { v: 'en', label: 'EN' }];
  return (
    <div className={clsx('inline-flex shrink-0 rounded-lg p-0.5 text-xs', dark ? 'bg-navy-900/60' : 'bg-slate-100')}>
      {opts.map((o) => (
        <button
          key={o.v}
          type="button"
          onClick={() => setLanguage(o.v)}
          className={clsx('rounded-md px-2 py-1 font-medium transition-colors',
            i18n.language === o.v
              ? dark ? 'bg-gold-500 text-navy-900' : 'bg-white text-navy-800 shadow-sm'
              : dark ? 'text-navy-100 hover:text-white' : 'text-slate-500 hover:text-slate-700')}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
