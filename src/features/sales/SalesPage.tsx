import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/auth/AuthProvider';
import { DateRange, type Range } from '@/components/DateRange';
import { Badge, Button, Card, Empty, ErrorBox, Field, Input, Loading, Modal, PageHeader, useToast } from '@/components/ui';
import { getDemoStore } from '@/demo/store';
import { SaleBreakdown } from './SaleBreakdown';
import { VoucherModal } from '@/features/pos/VoucherModal';
import { qk } from '@/hooks/data';
import { errorMessage } from '@/lib/errors';
import { formatDateTime, formatMMK, yangonDayBounds, yangonToday } from '@/lib/format';
import { fetchAll, supabase } from '@/lib/supabase';
import type { Sale } from '@/lib/types';
import { fetchSale, SALE_SELECT } from './api';

export function SalesPage() {
  const { t } = useTranslation();
  const { hasRole, demo } = useAuth();
  const toast = useToast();
  const qc = useQueryClient();
  const [range, setRange] = useState<Range>({ from: yangonToday(), to: yangonToday() });
  const [search, setSearch] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [voiding, setVoiding] = useState(false);
  const [reason, setReason] = useState('');

  const sales = useQuery({
    queryKey: ['sales', range, demo],
    queryFn: () => {
      const [start, end] = yangonDayBounds(range.from, range.to);
      if (demo) return structuredClone(getDemoStore().sales.filter((s) => s.created_at >= start && s.created_at < end));
      return fetchAll<Sale>((from, to) => supabase.from('sales').select(SALE_SELECT)
        .gte('created_at', start).lt('created_at', end).order('created_at', { ascending: false }).range(from, to));
    },
  });

  const detail = useQuery({ queryKey: ['sale', openId], queryFn: () => fetchSale(openId!), enabled: !!openId });

  const voidSale = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc('void_sale', { p_sale_id: openId, p_reason: reason });
      if (error) throw error;
    },
    onSuccess: () => {
      setVoiding(false);
      setReason('');
      toast(t('sales.voided'));
      void qc.invalidateQueries({ queryKey: ['sales'] });
      void qc.invalidateQueries({ queryKey: ['sale', openId] });
      void qc.invalidateQueries({ queryKey: qk.items });
    },
    onError: (e) => toast(errorMessage(e), 'error'),
  });

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (sales.data ?? []).filter((s) => !q || s.voucher_no.toLowerCase().includes(q) || (s.customer_name ?? '').toLowerCase().includes(q)
      || (s.customer_phone ?? '').includes(q) || (s.sale_items ?? []).some((i) => i.code.toLowerCase().includes(q)));
  }, [sales.data, search]);
  const completed = rows.filter((s) => s.status === 'completed');
  const total = completed.reduce((a, s) => a + Number(s.total), 0);

  return (
    <div>
      <PageHeader title={t('sales.title')}>
        <DateRange value={range} onChange={setRange} />
      </PageHeader>
      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        <Input className="max-w-none sm:max-w-xs" placeholder={`${t('common.search')}…`} value={search} onChange={(e) => setSearch(e.target.value)} />
        <span className="text-sm text-slate-600">{t('sales.count', { count: completed.length })} · <b className="tabular">{formatMMK(total)}</b></span>
      </div>
      <Card>
        {sales.isLoading ? <Loading /> : sales.error ? <ErrorBox error={sales.error} /> : rows.length === 0 ? <Empty /> : (
          <>
          <ul className="divide-y divide-slate-100 lg:hidden">
            {rows.map((s) => (
              <li key={s.id}>
                <button type="button" onClick={() => setOpenId(s.id)} className="w-full p-3 text-left hover:bg-gold-50">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-semibold text-navy-700">{s.voucher_no}</div>
                      <div className="text-xs text-slate-500">{formatDateTime(s.created_at)}</div>
                    </div>
                    <div className="shrink-0 text-right">
                      <div className="font-semibold tabular">{formatMMK(s.total)}</div>
                      {s.status === 'void' ? <Badge color="red">{t('sales.voided')}</Badge> : <Badge color="green">{t('sales.completed')}</Badge>}
                    </div>
                  </div>
                  <div className="mt-1 break-words text-sm">{s.customer_name || '—'}{s.customer_phone ? ` · ${s.customer_phone}` : ''}</div>
                  <div className="break-words text-xs text-slate-500">{(s.sale_items ?? []).map((i) => i.code).join(', ')}{s.seller?.full_name ? ` · ${s.seller.full_name}` : ''}</div>
                </button>
              </li>
            ))}
          </ul>
          <div className="hidden overflow-x-auto lg:block">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-2">{t('sales.voucherNo')}</th>
                  <th className="px-4 py-2">{t('sales.time')}</th>
                  <th className="px-4 py-2">{t('pos.customer')}</th>
                  <th className="px-4 py-2">{t('sales.items')}</th>
                  <th className="px-4 py-2">{t('sales.seller')}</th>
                  <th className="px-4 py-2 text-right">{t('common.total')}</th>
                  <th className="px-4 py-2">{t('common.status')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((s) => (
                  <tr key={s.id} onClick={() => setOpenId(s.id)} className="cursor-pointer hover:bg-gold-50">
                    <td className="px-4 py-2 font-semibold text-navy-700">{s.voucher_no}</td>
                    <td className="whitespace-nowrap px-4 py-2 text-slate-600">{formatDateTime(s.created_at)}</td>
                    <td className="px-4 py-2">{s.customer_name}{s.customer_phone && <span className="block text-xs text-slate-500">{s.customer_phone}</span>}</td>
                    <td className="px-4 py-2 text-xs">{(s.sale_items ?? []).map((i) => i.code).join(', ')}</td>
                    <td className="px-4 py-2 text-slate-600">{s.seller?.full_name}</td>
                    <td className="px-4 py-2 text-right font-semibold tabular">{formatMMK(s.total)}</td>
                    <td className="px-4 py-2">{s.status === 'void' ? <Badge color="red">{t('sales.voided')}</Badge> : <Badge color="green">{t('sales.completed')}</Badge>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        )}
      </Card>

      <VoucherModal open={!!openId} sale={detail.data ?? null} onClose={() => setOpenId(null)}
        extraActions={hasRole('admin') && detail.data?.status === 'completed' && (
          <Button variant="danger" onClick={() => setVoiding(true)}>{t('sales.void')}</Button>
        )}>
        {detail.data && <SaleBreakdown sale={detail.data} />}
      </VoucherModal>

      <Modal open={voiding} onClose={() => setVoiding(false)} title={t('sales.void')} size="sm"
        footer={<>
          <Button variant="secondary" onClick={() => setVoiding(false)}>{t('common.cancel')}</Button>
          <Button variant="danger" disabled={!reason.trim()} loading={voidSale.isPending} onClick={() => voidSale.mutate()}>{t('sales.void')}</Button>
        </>}>
        <p className="mb-3 text-sm text-slate-600">{t('sales.voidConfirm')}</p>
        <Field label={t('sales.voidReason')}><Input autoFocus value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
      </Modal>
    </div>
  );
}
