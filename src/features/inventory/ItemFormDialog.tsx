import { useMutation, useQueryClient } from '@tanstack/react-query';
import { clsx } from 'clsx';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Field, Input, Modal, NumberInput, Select, Textarea, useToast } from '@/components/ui';
import { qk, useCategories, usePricing } from '@/hooks/data';
import { errorMessage } from '@/lib/errors';
import { catName, formatKPY, formatMMK, formatNumber } from '@/lib/format';
import { DEFAULT_PURITY, type PricedFields } from '@/lib/pricing';
import { supabase } from '@/lib/supabase';
import type { Item, ItemStatus } from '@/lib/types';

interface FormState extends PricedFields {
  code: string;
  category_id: number | null;
  name: string;
  status: ItemStatus;
  notes: string;
}

const empty: FormState = {
  code: '', category_id: null, name: '', purity: DEFAULT_PURITY, status: 'in_stock', notes: '',
  weight_kyat: null, weight_pae: null, weight_yway: null, weight_grams: null,
  wastage_kyat: null, wastage_pae: null, wastage_yway: null, labour_fee: null,
};

export function ItemFormDialog({ open, onClose, item, defaultCategoryId }: {
  open: boolean; onClose: () => void; item: Item | null; defaultCategoryId?: number;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const qc = useQueryClient();
  const cats = useCategories();
  const { priceOf, totalWeightOf, weightOf, gpk, goldPrice } = usePricing();
  const [f, setF] = useState<FormState>(empty);
  const [mode, setMode] = useState<'kpy' | 'grams'>('kpy');
  const isNew = !item;

  useEffect(() => {
    if (!open) return;
    if (item) {
      setF({ ...empty, ...item, notes: item.notes ?? '' });
      const hasKpy = (item.weight_kyat ?? 0) + (item.weight_pae ?? 0) + (item.weight_yway ?? 0) > 0;
      setMode(!hasKpy && (item.weight_grams ?? 0) > 0 ? 'grams' : 'kpy');
    } else {
      setF({ ...empty, category_id: defaultCategoryId ?? null });
      setMode('kpy');
    }
  }, [open, item, defaultCategoryId]);

  // Suggest the next code when the category changes on a new item.
  useEffect(() => {
    if (!open || !isNew || !f.category_id) return;
    const prefix = cats.data?.find((c) => c.id === f.category_id)?.prefix;
    if (!prefix) return;
    let cancelled = false;
    supabase.rpc('next_item_code', { p_prefix: prefix }).then(({ data }) => {
      if (!cancelled && typeof data === 'string') setF((s) => ({ ...s, code: data }));
    });
    return () => { cancelled = true; };
  }, [open, isNew, f.category_id, cats.data]);

  const set = <K extends keyof FormState>(k: K) => (v: FormState[K]) => setF((s) => ({ ...s, [k]: v }));

  // Only the active weight mode is saved, matching the Excel rule (K/P/Y wins over grams).
  const payload = {
    code: f.code.trim().toUpperCase(),
    category_id: f.category_id,
    name: f.name.trim(),
    purity: f.purity ?? DEFAULT_PURITY,
    weight_kyat: mode === 'kpy' ? f.weight_kyat : null,
    weight_pae: mode === 'kpy' ? f.weight_pae : null,
    weight_yway: mode === 'kpy' ? f.weight_yway : null,
    weight_grams: mode === 'grams' ? f.weight_grams : null,
    wastage_kyat: f.wastage_kyat,
    wastage_pae: f.wastage_pae,
    wastage_yway: f.wastage_yway,
    labour_fee: Math.round(f.labour_fee ?? 0),
    status: f.status,
    notes: f.notes.trim() || null,
  };
  const weight = weightOf(payload);
  const valid = !!payload.code && !!payload.category_id && weight > 0 && (payload.purity ?? 0) > 0 && (payload.purity ?? 0) <= 16;

  const save = useMutation({
    mutationFn: async () => {
      const res = isNew
        ? await supabase.from('items').insert(payload)
        : await supabase.from('items').update(payload).eq('id', item!.id);
      if (res.error) throw res.error;
    },
    onSuccess: () => {
      toast(t('inventory.saved'));
      void qc.invalidateQueries({ queryKey: qk.items });
      onClose();
    },
    onError: (e) => toast(errorMessage(e), 'error'),
  });

  return (
    <Modal open={open} onClose={onClose} title={isNew ? t('inventory.addItem') : `${t('inventory.editItem')} · ${item?.code}`} size="lg"
      footer={<>
        <Button variant="secondary" onClick={onClose}>{t('common.cancel')}</Button>
        <Button onClick={() => save.mutate()} loading={save.isPending} disabled={!valid}>{t('common.save')}</Button>
      </>}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (valid) save.mutate(); }}>
        {item?.status === 'sold' && <p className="rounded-lg bg-amber-50 p-2 text-sm text-amber-800">{t('inventory.soldWarning')}</p>}
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label={t('item.category')}>
            <Select value={f.category_id ?? ''} onChange={(e) => set('category_id')(e.target.value ? Number(e.target.value) : null)} required>
              <option value="">—</option>
              {(cats.data ?? []).map((c) => <option key={c.id} value={c.id}>{c.prefix} · {catName(c)}</option>)}
            </Select>
          </Field>
          <Field label={t('item.code')}><Input value={f.code} onChange={(e) => set('code')(e.target.value.toUpperCase())} required /></Field>
          <Field label={t('item.purity')}><NumberInput value={f.purity} onChange={set('purity')} /></Field>
        </div>
        <Field label={t('item.name')}><Input value={f.name} onChange={(e) => set('name')(e.target.value)} /></Field>

        <fieldset className="rounded-lg border border-slate-200 p-3">
          <legend className="flex items-center gap-2 px-1 text-sm font-medium text-slate-700">
            {t('item.weight')}
            <span className="inline-flex rounded-md bg-slate-100 p-0.5 text-xs">
              {(['kpy', 'grams'] as const).map((m) => (
                <button key={m} type="button" onClick={() => setMode(m)}
                  className={clsx('rounded px-2 py-0.5', mode === m ? 'bg-white shadow-sm' : 'text-slate-500')}>
                  {m === 'kpy' ? t('item.kpy') : t('item.gramsMode')}
                </button>
              ))}
            </span>
          </legend>
          {mode === 'kpy' ? (
            <div className="grid grid-cols-3 gap-2">
              <Field label={t('unit.kyatFull')}><NumberInput value={f.weight_kyat} onChange={set('weight_kyat')} /></Field>
              <Field label={t('unit.paeFull')}><NumberInput value={f.weight_pae} onChange={set('weight_pae')} /></Field>
              <Field label={t('unit.ywayFull')}><NumberInput value={f.weight_yway} onChange={set('weight_yway')} /></Field>
            </div>
          ) : (
            <Field label={t('item.grams')}><NumberInput value={f.weight_grams} onChange={set('weight_grams')} /></Field>
          )}
          <p className="mt-1 text-xs text-slate-500">
            {mode === 'kpy' ? t('item.gramsEquivalent', { g: formatNumber(weight * gpk, 3) }) : formatKPY(weight)}
          </p>
        </fieldset>

        <div className="grid gap-3 sm:grid-cols-[3fr_2fr]">
          <fieldset className="rounded-lg border border-slate-200 p-3">
            <legend className="px-1 text-sm font-medium text-slate-700">{t('item.wastage')}</legend>
            <div className="grid grid-cols-3 gap-2">
              <Field label={t('unit.kyatFull')}><NumberInput value={f.wastage_kyat} onChange={set('wastage_kyat')} /></Field>
              <Field label={t('unit.paeFull')}><NumberInput value={f.wastage_pae} onChange={set('wastage_pae')} /></Field>
              <Field label={t('unit.ywayFull')}><NumberInput value={f.wastage_yway} onChange={set('wastage_yway')} /></Field>
            </div>
          </fieldset>
          <Field label={`${t('item.labour')} (${t('unit.mmk')})`}><NumberInput value={f.labour_fee} onChange={set('labour_fee')} /></Field>
        </div>

        {!isNew && (
          <Field label={t('common.status')}>
            <Select value={f.status} onChange={(e) => set('status')(e.target.value as ItemStatus)}>
              {(['in_stock', 'sold', 'removed'] as const).map((s) => <option key={s} value={s}>{t(`item.status.${s}`)}</option>)}
            </Select>
          </Field>
        )}
        <Field label={t('item.notes')}><Textarea value={f.notes} onChange={(e) => set('notes')(e.target.value)} rows={2} /></Field>

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-gold-50 p-3 ring-1 ring-gold-300">
          <div className="min-w-0 text-sm text-slate-700">
            {t('item.totalWeight')}: <b className="break-words">{formatKPY(totalWeightOf(payload))}</b>
            <div className="text-xs text-slate-500">{t('item.pricePreview')} ({formatMMK(goldPrice)})</div>
          </div>
          <div className="text-xl font-bold text-navy-900 tabular sm:text-2xl">{formatMMK(weight > 0 ? priceOf(payload) : null)}</div>
        </div>
        <button type="submit" hidden />
      </form>
    </Modal>
  );
}
