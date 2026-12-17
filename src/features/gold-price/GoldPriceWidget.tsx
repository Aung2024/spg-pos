import { Coins, Pencil } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/auth/AuthProvider';
import { useGoldPrice } from '@/hooks/data';
import { formatDateTime, formatMMK } from '@/lib/format';
import { GoldPriceDialog } from './GoldPriceDialog';

export function GoldPriceWidget() {
  const { t } = useTranslation();
  const { hasRole } = useAuth();
  const gold = useGoldPrice();
  const [open, setOpen] = useState(false);
  const canSet = hasRole('admin', 'account');
  return (
    <>
      <button
        onClick={() => setOpen(true)}
        title={gold.data ? formatDateTime(gold.data.created_at) : undefined}
        className="group ml-auto flex min-w-0 items-center gap-1.5 rounded-lg border border-gold-400/40 bg-navy-900/40 px-2 py-1.5 text-left transition-colors hover:bg-navy-900/70 sm:gap-2 sm:px-3"
      >
        <Coins className="h-5 w-5 shrink-0 text-gold-400" />
        <span className="min-w-0 leading-tight">
          <span className="hidden truncate text-[11px] text-navy-100 sm:block">{t('gold.current')}</span>
          <span className="block truncate text-sm font-bold text-gold-300 tabular sm:text-base">{gold.data ? formatMMK(gold.data.price_per_kyat) : t('gold.notSet')}</span>
        </span>
        {canSet && <Pencil className="h-3.5 w-3.5 shrink-0 text-navy-200 group-hover:text-gold-300" />}
      </button>
      <GoldPriceDialog open={open} onClose={() => setOpen(false)} />
    </>
  );
}
