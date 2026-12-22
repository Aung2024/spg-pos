import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge, Button, Card, Field, Input, Loading, NumberInput, PageHeader, Textarea, useToast } from '@/components/ui';
import { useAuth } from '@/auth/AuthProvider';
import { GoldPriceWidget } from '@/features/gold-price/GoldPriceWidget';
import { GOLD_RATES } from '@/lib/types';
import { qk, useCategories, useExpenseCategories, useSettings } from '@/hooks/data';
import { errorMessage } from '@/lib/errors';
import { supabase } from '@/lib/supabase';
import type { Settings } from '@/lib/types';

export function SettingsPage() {
  const { t } = useTranslation();
  const { hasRole } = useAuth();
  return (
    <div className="space-y-4">
      <PageHeader title={t('settings.title')} />
      <div className="grid gap-4 sm:grid-cols-2">
        {GOLD_RATES.map((rate) => <GoldPriceWidget key={rate} rate={rate} />)}
      </div>
      {hasRole('admin') && <AdminSettings />}
    </div>
  );
}

function AdminSettings() {
  const settings = useSettings();
  return (
    <>
      {settings.isLoading || !settings.data ? <Loading /> : <SettingsForm initial={settings.data} />}
      <div className="grid gap-4 lg:grid-cols-2">
        <ExpenseCategories />
        <ItemCategories />
      </div>
    </>
  );
}

function SettingsForm({ initial }: { initial: Settings }) {
  const { t } = useTranslation();
  const toast = useToast();
  const qc = useQueryClient();
  const [s, setS] = useState(initial);
  useEffect(() => setS(initial), [initial]);
  const text = (k: keyof Settings) => ({ value: String(s[k] ?? ''), onChange: (e: { target: { value: string } }) => setS({ ...s, [k]: e.target.value }) });

  const save = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from('settings').update({
        grams_per_kyat: s.grams_per_kyat, tax_percent: s.tax_percent, shop_name: s.shop_name, shop_subtitle: s.shop_subtitle,
        shop_address: s.shop_address, shop_phone: s.shop_phone, shop_tagline: s.shop_tagline,
        voucher_terms: s.voucher_terms, voucher_footer: s.voucher_footer,
      }).eq('id', true);
      if (error) throw error;
    },
    onSuccess: () => { toast(t('settings.saved')); void qc.invalidateQueries({ queryKey: qk.settings }); },
    onError: (e) => toast(errorMessage(e), 'error'),
  });

  return (
    <Card title={`${t('settings.general')} · ${t('settings.shop')}`} actions={<Button onClick={() => save.mutate()} loading={save.isPending}>{t('common.save')}</Button>}>
      <div className="grid gap-4 p-4 md:grid-cols-2">
        <Field label={t('settings.gramsPerKyat')}><NumberInput value={s.grams_per_kyat} onChange={(v) => setS({ ...s, grams_per_kyat: v ?? 0 })} /></Field>
        <Field label={t('settings.taxPercent')}><NumberInput value={s.tax_percent} onChange={(v) => setS({ ...s, tax_percent: v ?? 0 })} /></Field>
        <Field label={t('settings.shopName')}><Input {...text('shop_name')} /></Field>
        <Field label={t('settings.shopSubtitle')}><Input {...text('shop_subtitle')} /></Field>
        <Field label={t('settings.shopAddress')} className="md:col-span-2"><Input {...text('shop_address')} /></Field>
        <Field label={t('settings.shopPhone')}><Input {...text('shop_phone')} /></Field>
        <Field label={t('settings.shopTagline')}><Input {...text('shop_tagline')} /></Field>
        <Field label={t('settings.voucherTerms')} className="md:col-span-2"><Textarea {...text('voucher_terms')} /></Field>
        <Field label={t('settings.voucherFooter')} className="md:col-span-2"><Input {...text('voucher_footer')} /></Field>
      </div>
    </Card>
  );
}

function ExpenseCategories() {
  const { t } = useTranslation();
  const toast = useToast();
  const qc = useQueryClient();
  const cats = useExpenseCategories();
  const [my, setMy] = useState('');
  const [en, setEn] = useState('');
  const refresh = () => void qc.invalidateQueries({ queryKey: qk.expenseCategories });

  const add = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from('expense_categories').insert({ name_my: my.trim(), name_en: en.trim() || my.trim(), sort: (cats.data?.length ?? 0) + 1 });
      if (error) throw error;
    },
    onSuccess: () => { setMy(''); setEn(''); refresh(); },
    onError: (e) => toast(errorMessage(e), 'error'),
  });
  const toggle = useMutation({
    mutationFn: async ({ id, active }: { id: number; active: boolean }) => {
      const { error } = await supabase.from('expense_categories').update({ active }).eq('id', id);
      if (error) throw error;
    },
    onSuccess: refresh,
    onError: (e) => toast(errorMessage(e), 'error'),
  });

  return (
    <Card title={t('settings.expenseCategories')}>
      <ul className="divide-y divide-slate-100 text-sm">
        {(cats.data ?? []).map((c) => (
          <li key={c.id} className="flex items-center justify-between gap-3 px-4 py-2">
            <span className="min-w-0 break-words">{c.name_my} <span className="text-slate-400">· {c.name_en}</span></span>
            <button className="shrink-0" onClick={() => toggle.mutate({ id: c.id, active: !c.active })}>
              {c.active ? <Badge color="green">{t('common.active')}</Badge> : <Badge>{t('common.inactive')}</Badge>}
            </button>
          </li>
        ))}
      </ul>
      <form className="flex flex-col gap-2 border-t border-slate-100 p-3 sm:flex-row sm:items-center" onSubmit={(e) => { e.preventDefault(); if (my.trim()) add.mutate(); }}>
        <Input placeholder={t('settings.nameMy')} value={my} onChange={(e) => setMy(e.target.value)} />
        <Input placeholder={t('settings.nameEn')} value={en} onChange={(e) => setEn(e.target.value)} />
        <Button type="submit" className="shrink-0" disabled={!my.trim()} loading={add.isPending}><Plus className="h-4 w-4" /></Button>
      </form>
    </Card>
  );
}

function ItemCategories() {
  const { t } = useTranslation();
  const toast = useToast();
  const qc = useQueryClient();
  const cats = useCategories();
  const [prefix, setPrefix] = useState('');
  const [my, setMy] = useState('');
  const [en, setEn] = useState('');

  const add = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from('categories').insert({ prefix, name_my: my.trim(), name_en: en.trim() || my.trim(), sort: (cats.data?.length ?? 0) + 1 });
      if (error) throw error;
    },
    onSuccess: () => { setPrefix(''); setMy(''); setEn(''); void qc.invalidateQueries({ queryKey: qk.categories }); },
    onError: (e) => toast(errorMessage(e), 'error'),
  });

  return (
    <Card title={t('settings.itemCategories')}>
      <ul className="divide-y divide-slate-100 text-sm">
        {(cats.data ?? []).map((c) => (
          <li key={c.id} className="flex items-center gap-3 px-4 py-2">
            <span className="w-10 shrink-0 font-bold text-navy-700">{c.prefix}</span>
            <span className="min-w-0 break-words">{c.name_my} <span className="text-slate-400">· {c.name_en}</span></span>
          </li>
        ))}
      </ul>
      <form className="flex flex-col gap-2 border-t border-slate-100 p-3 sm:flex-row sm:items-center" onSubmit={(e) => { e.preventDefault(); if (prefix && my.trim()) add.mutate(); }}>
        <Input className="sm:!w-20" placeholder={t('settings.prefix')} value={prefix} maxLength={3} onChange={(e) => setPrefix(e.target.value.toUpperCase().replace(/[^A-Z]/g, ''))} />
        <Input placeholder={t('settings.nameMy')} value={my} onChange={(e) => setMy(e.target.value)} />
        <Input placeholder={t('settings.nameEn')} value={en} onChange={(e) => setEn(e.target.value)} />
        <Button type="submit" className="shrink-0" disabled={!prefix || !my.trim()} loading={add.isPending}><Plus className="h-4 w-4" /></Button>
      </form>
    </Card>
  );
}
