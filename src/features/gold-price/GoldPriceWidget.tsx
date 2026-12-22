import { Coins, Pencil } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Card, ErrorBox, Loading } from '@/components/ui';
import { useGoldPrice } from '@/hooks/data';
import { formatDateTime, formatMMK } from '@/lib/format';
import type { GoldRate } from '@/lib/types';
import { GoldPriceDialog } from './GoldPriceDialog';

export function GoldPriceWidget({ rate }: { rate: GoldRate }) {
  const { t } = useTranslation();
  const gold = useGoldPrice(rate);
  const [open, setOpen] = useState(false);
  return (
    <Card title={<span className="flex items-center gap-2"><Coins className="h-5 w-5 text-gold-600" />{t(`gold.${rate}`)}</span>}
      actions={<Button size="sm" variant="secondary" disabled={!gold.isSuccess || gold.needsMigration} onClick={() => setOpen(true)}>
        <Pencil className="h-4 w-4" />{t('gold.set')}
      </Button>}>
      <div className="p-4">
        {gold.isLoading ? <Loading /> : gold.error ? <ErrorBox error={gold.error} /> : gold.needsMigration && rate === 'G' ? <p className="text-sm text-amber-800">{t('gold.migrationRequired')}</p> : <>
          <div className="text-xl font-bold tabular text-navy-800">{gold.data ? formatMMK(gold.data.price_per_kyat) : t('gold.notSet')}</div>
          <div className="mt-1 text-xs text-slate-500">{t('unit.perKyat')}{gold.data && ` · ${formatDateTime(gold.data.created_at)}`}</div>
        </>}
      </div>
      {!gold.needsMigration && <GoldPriceDialog rate={rate} open={open} onClose={() => setOpen(false)} />}
    </Card>
  );
}
