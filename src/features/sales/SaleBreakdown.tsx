import { useTranslation } from 'react-i18next';
import { formatMMK } from '@/lib/format';
import { voucherLabour } from '@/lib/pricing';
import type { Sale } from '@/lib/types';

/** Staff-only summary of the saved prices, outside the customer voucher and print portal. */
export function SaleBreakdown({ sale }: { sale: Sale }) {
  const { t } = useTranslation();
  return (
    <details className="mt-3 rounded-lg border border-slate-200 bg-slate-50 text-sm print:hidden">
      <summary className="cursor-pointer px-3 py-2 font-semibold text-navy-700">{t('sales.breakdown')}</summary>
      <div className="space-y-3 px-3 pb-3">
        <dl>
          <Amount label={t('gold.A')} value={sale.gold_price_per_kyat} />
          <Amount label={t('gold.G')} value={sale.government_price_per_kyat} />
        </dl>
        {sale.sale_items?.map((line) => {
          const reference = line.government_gold_amount;
          return (
            <div key={line.item_id} className="rounded-lg border border-slate-200 bg-white p-3">
              <div className="font-semibold">{line.code} · {line.name}</div>
              <dl>
                {reference != null && <>
                  <Amount label={t('sales.referenceValue')} value={reference} />
                  <Amount label={t('item.labour') + ' (G − A)'} value={voucherLabour([line])} />
                </>}
                <Amount label={t('sales.inventoryLabour')} value={line.labour_fee} />
                <Amount label={t('voucher.amount')} value={line.line_price} />
              </dl>
            </div>
          );
        })}
        <dl>
          <Amount label={t('pos.subtotal')} value={sale.subtotal} />
          <Amount label={t('pos.discount')} value={-sale.discount || 0} />
          <Amount label={t('pos.tax')} value={sale.tax} />
          <Amount label={t('pos.grandTotal')} value={sale.total} />
        </dl>
      </div>
    </details>
  );
}

function Amount({ label, value }: { label: string; value: number | null }) {
  return (
    <div className="flex justify-between gap-3 py-0.5">
      <dt className="text-slate-600">{label}</dt>
      <dd className="text-right font-medium tabular">{formatMMK(value)}</dd>
    </div>
  );
}
