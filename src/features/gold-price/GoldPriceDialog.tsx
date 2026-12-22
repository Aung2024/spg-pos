import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/auth/AuthProvider';
import { Button, Field, Input, Modal, NumberInput, Spinner, useToast } from '@/components/ui';
import { qk, useGoldPrice, useGoldPriceHistory } from '@/hooks/data';
import { errorMessage } from '@/lib/errors';
import { formatDateTime, formatMMK } from '@/lib/format';
import { isDemo } from '@/demo/mode';
import { getDemoStore } from '@/demo/store';
import type { GoldRate } from '@/lib/types';
import { supabase } from '@/lib/supabase';

export function GoldPriceDialog({ rate, open, onClose }: { rate: GoldRate; open: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const { session, hasRole } = useAuth();
  const canSet = hasRole('admin', 'account');
  const toast = useToast();
  const qc = useQueryClient();
  const current = useGoldPrice(rate);
  const history = useGoldPriceHistory(rate, open);
  const [price, setPrice] = useState<number | null>(null);
  const [note, setNote] = useState('');

  useEffect(() => {
    if (open) {
      setPrice(current.data?.price_per_kyat ?? null);
      setNote('');
    }
  }, [open, current.data?.price_per_kyat]);

  const save = useMutation({
    mutationFn: async () => {
      if (isDemo()) {
        const s = getDemoStore();
        s.goldPrices.unshift({
          rate,
          id: (s.goldPrices[0]?.id ?? 0) + 1,
          price_per_kyat: Math.round(price!),
          note: note.trim() || null,
          set_by: s.profile.id,
          created_at: new Date().toISOString(),
          setter: { full_name: s.profile.full_name },
        });
        return;
      }
      const { error } = await supabase.from('gold_prices').insert({ rate, price_per_kyat: Math.round(price!), note: note.trim() || null, set_by: session!.user.id });
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qk.gold });
      toast(t('gold.updated'));
      onClose();
    },
    onError: (e) => toast(errorMessage(e), 'error'),
  });

  const valid = price != null && Number.isSafeInteger(price) && price > 0 && price !== current.data?.price_per_kyat;
  function submit() {
    if (!valid || save.isPending) return;
    const old = current.data?.price_per_kyat;
    if (old) {
      const pct = Math.abs((price - old) / old) * 100;
      if (pct >= 10 && !window.confirm(t('gold.confirmBig', { pct: pct.toFixed(1) }))) return;
    }
    save.mutate();
  }

  return (
    <Modal open={open} onClose={onClose} title={t(`gold.${rate}`)} size="md"
      footer={canSet && (<>
        <Button variant="secondary" onClick={onClose}>{t('common.cancel')}</Button>
        <Button variant="gold" onClick={submit} loading={save.isPending} disabled={!valid}>{t('common.save')}</Button>
      </>)}>
      <div className="space-y-4">
        {canSet && (
          <form onSubmit={(e) => { e.preventDefault(); submit(); }} className="space-y-3">
            <Field label={t('gold.newPrice')} hint={t('gold.help')}>
              <NumberInput autoFocus value={price} onChange={setPrice} className="text-lg font-semibold" />
            </Field>
            {price != null && price > 0 && <p className="text-sm text-slate-600">{formatMMK(price)} / {t('unit.perKyat')}</p>}
            <Field label={<>{t('common.note')} <span className="text-slate-400">({t('common.optional')})</span></>}>
              <Input value={note} onChange={(e) => setNote(e.target.value)} />
            </Field>
          </form>
        )}
        <div>
          <h3 className="mb-2 text-sm font-semibold text-slate-700">{t('gold.history')}</h3>
          {history.isLoading ? <Spinner /> : (
            <ul className="max-h-64 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200 text-sm">
              {(history.data ?? []).map((g) => (
                <li key={g.id} className="flex flex-col gap-0.5 px-3 py-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                  <span className="shrink-0 font-semibold tabular">{formatMMK(g.price_per_kyat)}</span>
                  <span className="min-w-0 text-xs text-slate-500 sm:text-right">
                    {formatDateTime(g.created_at)}{g.setter?.full_name ? ` · ${g.setter.full_name}` : ''}{g.note ? ` · ${g.note}` : ''}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </Modal>
  );
}
