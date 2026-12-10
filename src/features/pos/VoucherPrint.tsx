import { clsx } from 'clsx';
import i18n from '@/lib/i18n';
import { formatDateTime, formatGrams, formatKPY, formatMMK, formatNumber } from '@/lib/format';
import { wastageKyat, weightKyat } from '@/lib/pricing';
import type { Sale, Settings } from '@/lib/types';

/**
 * Customer voucher, modelled on the shop's printed voucher (navy/gold header, terms, signatures).
 * Always rendered in Myanmar regardless of the UI language. Sized for A5 portrait.
 */
export function VoucherPrint({ sale, settings, className }: { sale: Sale; settings: Settings; className?: string }) {
  const t = i18n.getFixedT('my');
  const mmk = (v: number) => `${formatMMK(v, false)}`;
  const gpk = Number(sale.grams_per_kyat);
  const items = sale.sale_items ?? [];
  const isVoid = sale.status === 'void';

  return (
    <div lang="my" className={clsx('relative mx-auto w-full max-w-[148mm] overflow-hidden bg-white text-[11px] leading-relaxed text-slate-900', className)}>
      {isVoid && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
          <span className="-rotate-12 rounded-xl border-8 border-red-500/60 px-6 py-2 text-6xl font-black text-red-500/60">{t('voucher.void')}</span>
        </div>
      )}

      {/* Header */}
      <header className="bg-navy-800 px-4 pb-3 pt-4 text-white" style={{ backgroundColor: '#1d2f69' }}>
        <div className="flex items-center gap-3">
          <img src="/logo-mark.png" alt="" className="h-16 w-16 shrink-0" />
          <div className="min-w-0">
            <div className="text-[26px] font-bold leading-tight" style={{ color: '#f0cf73' }}>{settings.shop_name}</div>
            <div className="text-[13px] font-semibold" style={{ color: '#f0cf73' }}>{settings.shop_subtitle}</div>
          </div>
        </div>
        <div className="mt-2 text-[10px] text-navy-100">{settings.shop_address}</div>
        <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[13px] font-bold" style={{ color: '#f0cf73' }}>☎ {settings.shop_phone}</span>
          {settings.shop_tagline && <span className="rounded-full bg-white px-2 py-0.5 text-[9px] font-semibold text-navy-800">({settings.shop_tagline})</span>}
        </div>
      </header>

      <div className="px-4 py-3">
        {/* Customer & voucher info */}
        <div className="grid grid-cols-2 gap-x-4 gap-y-1">
          <InfoRow label={t('voucher.name')} value={sale.customer_name} />
          <InfoRow label={t('voucher.date')} value={formatDateTime(sale.created_at)} />
          <InfoRow label={t('voucher.address')} value={sale.customer_address} />
          <InfoRow label={t('voucher.no')} value={sale.voucher_no} strong />
          <InfoRow label={t('voucher.phone')} value={sale.customer_phone} />
          <InfoRow label={t('voucher.seller')} value={sale.seller?.full_name} />
        </div>

        <div className="mt-2 flex justify-between rounded px-2 py-1 text-[10px]" style={{ backgroundColor: '#eef2fb' }}>
          <span>{t('voucher.goldPrice')} ({t('unit.perKyat')})</span>
          <span className="font-semibold tabular">{mmk(sale.gold_price_per_kyat)} {t('unit.mmk')}</span>
        </div>

        {/* Items */}
        <table className="mt-2 w-full border-collapse text-[10px]">
          <thead>
            <tr className="text-white" style={{ backgroundColor: '#243b84' }}>
              <Th className="w-5">#</Th>
              <Th className="text-left">{t('item.code')} / {t('voucher.item')}</Th>
              <Th>{t('item.purity')}</Th>
              <Th>{t('item.weight')}</Th>
              <Th>{t('item.wastage')}</Th>
              <Th>{t('item.totalWeight')}</Th>
              <Th>{t('item.labour')}</Th>
              <Th className="text-right">{t('voucher.amount')}</Th>
            </tr>
          </thead>
          <tbody>
            {items.map((si, idx) => {
              const w = weightKyat(si, gpk);
              return (
                <tr key={si.id} className="border-b border-slate-200 align-top">
                  <Td className="text-center">{idx + 1}</Td>
                  <Td>
                    <div className="font-semibold">{si.code}</div>
                    <div>{si.category_my} · {si.name}</div>
                  </Td>
                  <Td className="text-center">{formatNumber(si.purity)}</Td>
                  <Td className="text-center">{formatKPY(w, t)}<div className="text-slate-500">{formatGrams(w * gpk)}</div></Td>
                  <Td className="text-center">{formatKPY(wastageKyat(si), t)}</Td>
                  <Td className="text-center">{formatKPY(Number(si.total_weight_kyat), t)}</Td>
                  <Td className="text-right tabular">{si.labour_fee ? mmk(si.labour_fee) : '—'}</Td>
                  <Td className="text-right font-semibold tabular">{mmk(si.line_price)}</Td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {/* Totals */}
        <div className="mt-2 flex justify-end">
          <table className="w-1/2 text-[11px]">
            <tbody>
              <TotalRow label={t('voucher.subtotal')} value={mmk(sale.subtotal)} />
              {sale.discount > 0 && <TotalRow label={t('voucher.discount')} value={`− ${mmk(sale.discount)}`} />}
              {sale.tax > 0 && <TotalRow label={t('voucher.tax')} value={mmk(sale.tax)} />}
              <tr className="text-white" style={{ backgroundColor: '#1d2f69' }}>
                <td className="px-2 py-1 font-semibold">{t('voucher.total')}</td>
                <td className="px-2 py-1 text-right text-[13px] font-bold tabular" style={{ color: '#f0cf73' }}>{mmk(sale.total)} {t('unit.mmk')}</td>
              </tr>
              <TotalRow label={t('voucher.payment')} value={t(`payment.${sale.payment_method}`)} />
            </tbody>
          </table>
        </div>
        {sale.note && <p className="mt-1 text-[10px] text-slate-600">{t('common.note')}: {sale.note}</p>}

        {/* Terms & signatures */}
        <div className="mt-3 whitespace-pre-line text-[10px] text-slate-700">{settings.voucher_terms}</div>
        <div className="mt-6 grid grid-cols-2 gap-6 text-[10px]">
          <div className="border-t border-dotted border-slate-500 pt-1 text-center">{t('voucher.staffSign')}</div>
          <div className="border-t border-dotted border-slate-500 pt-1 text-center">{t('voucher.recorderSign')}</div>
        </div>
        {settings.voucher_footer && <p className="mt-3 text-center text-[10px] font-semibold text-navy-800">{settings.voucher_footer}</p>}
      </div>
    </div>
  );
}

function InfoRow({ label, value, strong }: { label: string; value?: string | null; strong?: boolean }) {
  return (
    <div className="flex gap-2 border-b border-dotted border-slate-300 py-0.5">
      <span className="shrink-0 text-slate-600">{label}</span>
      <span className={clsx('min-w-0 flex-1 truncate text-right', strong && 'font-bold text-navy-800')}>{value || ''}</span>
    </div>
  );
}

function Th({ children, className }: { children: React.ReactNode; className?: string }) {
  return <th className={clsx('px-1 py-1 text-center font-semibold', className)}>{children}</th>;
}
function Td({ children, className }: { children: React.ReactNode; className?: string }) {
  return <td className={clsx('px-1 py-1', className)}>{children}</td>;
}
function TotalRow({ label, value }: { label: string; value: string }) {
  return (
    <tr className="border-b border-slate-200">
      <td className="px-2 py-0.5 text-slate-600">{label}</td>
      <td className="px-2 py-0.5 text-right tabular">{value}</td>
    </tr>
  );
}
