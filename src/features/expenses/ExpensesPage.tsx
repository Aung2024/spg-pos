import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Paperclip, Pencil, Plus, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/auth/AuthProvider';
import { DateRange, type Range } from '@/components/DateRange';
import { Button, Card, Empty, ErrorBox, Field, Input, Loading, Modal, NumberInput, PageHeader, Select, Textarea, useToast } from '@/components/ui';
import { useExpenseCategories } from '@/hooks/data';
import { errorMessage } from '@/lib/errors';
import { catName, formatDate, formatMMK, monthStart, yangonToday } from '@/lib/format';
import { fetchAll, supabase } from '@/lib/supabase';
import type { Expense } from '@/lib/types';

export function ExpensesPage() {
  const { t } = useTranslation();
  const { hasRole, session } = useAuth();
  const toast = useToast();
  const qc = useQueryClient();
  const cats = useExpenseCategories();
  const [range, setRange] = useState<Range>({ from: monthStart(), to: yangonToday() });
  const [catFilter, setCatFilter] = useState<number | 'all'>('all');
  const [editing, setEditing] = useState<Expense | null>(null);
  const [formOpen, setFormOpen] = useState(false);

  const expenses = useQuery({
    queryKey: ['expenses', range],
    queryFn: () => fetchAll<Expense>((from, to) => supabase.from('expenses').select('*, creator:profiles(full_name)')
      .gte('expense_date', range.from).lte('expense_date', range.to)
      .order('expense_date', { ascending: false }).order('created_at', { ascending: false }).range(from, to)),
  });

  const catById = useMemo(() => new Map((cats.data ?? []).map((c) => [c.id, c])), [cats.data]);
  const rows = (expenses.data ?? []).filter((e) => catFilter === 'all' || e.category_id === catFilter);
  const total = rows.reduce((s, e) => s + Number(e.amount), 0);
  const byCat = useMemo(() => {
    const m = new Map<number, number>();
    for (const e of expenses.data ?? []) m.set(e.category_id, (m.get(e.category_id) ?? 0) + Number(e.amount));
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [expenses.data]);
  const grand = byCat.reduce((s, [, v]) => s + v, 0);

  const canEdit = (e: Expense) => hasRole('admin')
    || (hasRole('account') && e.created_by === session?.user.id
      && new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Yangon' }).format(new Date(e.created_at)) === yangonToday());

  const del = useMutation({
    mutationFn: async (e: Expense) => {
      const { error } = await supabase.from('expenses').delete().eq('id', e.id);
      if (error) throw error;
      if (e.receipt_path) await supabase.storage.from('receipts').remove([e.receipt_path]);
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['expenses'] }),
    onError: (e) => toast(errorMessage(e), 'error'),
  });

  async function openReceipt(path: string) {
    const { data, error } = await supabase.storage.from('receipts').createSignedUrl(path, 300);
    if (error) toast(errorMessage(error), 'error');
    else window.open(data.signedUrl, '_blank', 'noopener');
  }

  return (
    <div>
      <PageHeader title={t('expenses.title')}>
        <DateRange value={range} onChange={setRange} />
        <Button onClick={() => { setEditing(null); setFormOpen(true); }}><Plus className="h-4 w-4" />{t('expenses.add')}</Button>
      </PageHeader>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0">
          <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
            <Select className="sm:!w-auto" value={catFilter} onChange={(e) => setCatFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))}>
              <option value="all">{t('common.all')}</option>
              {(cats.data ?? []).map((c) => <option key={c.id} value={c.id}>{catName(c)}</option>)}
            </Select>
            <span className="text-sm text-slate-600">{t('common.total')}: <b className="tabular">{formatMMK(total)}</b></span>
          </div>
          <Card>
            {expenses.isLoading ? <Loading /> : expenses.error ? <ErrorBox error={expenses.error} /> : rows.length === 0 ? <Empty /> : (
              <>
              <ul className="divide-y divide-slate-100 lg:hidden">
                {rows.map((e) => (
                  <li key={e.id} className="space-y-2 p-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="font-medium">{catName(catById.get(e.category_id))}</div>
                        <div className="text-xs text-slate-500">{formatDate(e.expense_date)} · {e.creator?.full_name}</div>
                      </div>
                      <div className="shrink-0 font-semibold tabular">{formatMMK(e.amount)}</div>
                    </div>
                    {e.description && <p className="break-words text-sm text-slate-600">{e.description}</p>}
                    <div className="flex flex-wrap gap-1">
                      {e.receipt_path && <Button variant="ghost" size="sm" onClick={() => void openReceipt(e.receipt_path!)} title={t('expenses.viewReceipt')}><Paperclip className="h-4 w-4" />{t('expenses.viewReceipt')}</Button>}
                      {canEdit(e) && <Button variant="ghost" size="sm" onClick={() => { setEditing(e); setFormOpen(true); }} title={t('common.edit')}><Pencil className="h-4 w-4" />{t('common.edit')}</Button>}
                      {hasRole('admin') && <Button variant="ghost" size="sm" onClick={() => window.confirm(t('expenses.deleteConfirm')) && del.mutate(e)} title={t('common.delete')}><Trash2 className="h-4 w-4 text-red-500" />{t('common.delete')}</Button>}
                    </div>
                  </li>
                ))}
              </ul>
              <div className="hidden overflow-x-auto lg:block">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-left text-xs text-slate-500">
                    <tr>
                      <th className="px-3 py-2">{t('common.date')}</th>
                      <th className="px-3 py-2">{t('expenses.category')}</th>
                      <th className="px-3 py-2">{t('expenses.description')}</th>
                      <th className="px-3 py-2 text-right">{t('expenses.amount')}</th>
                      <th className="px-3 py-2">{t('expenses.addedBy')}</th>
                      <th className="px-3 py-2" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rows.map((e) => (
                      <tr key={e.id} className="hover:bg-slate-50">
                        <td className="whitespace-nowrap px-3 py-2">{formatDate(e.expense_date)}</td>
                        <td className="whitespace-nowrap px-3 py-2">{catName(catById.get(e.category_id))}</td>
                        <td className="px-3 py-2 text-slate-600">{e.description}</td>
                        <td className="whitespace-nowrap px-3 py-2 text-right font-semibold tabular">{formatMMK(e.amount)}</td>
                        <td className="px-3 py-2 text-slate-500">{e.creator?.full_name}</td>
                        <td className="whitespace-nowrap px-3 py-2 text-right">
                          {e.receipt_path && <Button variant="ghost" size="sm" onClick={() => void openReceipt(e.receipt_path!)} title={t('expenses.viewReceipt')}><Paperclip className="h-4 w-4" /></Button>}
                          {canEdit(e) && <Button variant="ghost" size="sm" onClick={() => { setEditing(e); setFormOpen(true); }} title={t('common.edit')}><Pencil className="h-4 w-4" /></Button>}
                          {hasRole('admin') && <Button variant="ghost" size="sm" onClick={() => window.confirm(t('expenses.deleteConfirm')) && del.mutate(e)} title={t('common.delete')}><Trash2 className="h-4 w-4 text-red-500" /></Button>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              </>
            )}
          </Card>
        </div>

        <Card title={t('expenses.byCategory')} className="h-fit">
          <ul className="space-y-2 p-4 text-sm">
            {byCat.length === 0 && <li className="text-slate-500">{t('common.empty')}</li>}
            {byCat.map(([id, v]) => (
              <li key={id}>
                <div className="flex items-baseline justify-between gap-3"><span className="min-w-0 break-words">{catName(catById.get(id))}</span><span className="shrink-0 font-semibold tabular">{formatMMK(v)}</span></div>
                <div className="mt-1 h-1.5 rounded-full bg-slate-100"><div className="h-1.5 rounded-full bg-gold-500" style={{ width: `${(v / grand) * 100}%` }} /></div>
              </li>
            ))}
            {byCat.length > 0 && <li className="flex justify-between border-t border-slate-100 pt-2 font-bold"><span>{t('common.total')}</span><span className="tabular">{formatMMK(grand)}</span></li>}
          </ul>
        </Card>
      </div>

      <ExpenseFormDialog open={formOpen} onClose={() => setFormOpen(false)} expense={editing} />
    </div>
  );
}

function ExpenseFormDialog({ open, onClose, expense }: { open: boolean; onClose: () => void; expense: Expense | null }) {
  const { t } = useTranslation();
  const toast = useToast();
  const qc = useQueryClient();
  const { session } = useAuth();
  const cats = useExpenseCategories();
  const [date, setDate] = useState(yangonToday());
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [amount, setAmount] = useState<number | null>(null);
  const [description, setDescription] = useState('');
  const [file, setFile] = useState<File | null>(null);

  useEffect(() => {
    if (!open) return;
    setDate(expense?.expense_date ?? yangonToday());
    setCategoryId(expense?.category_id ?? null);
    setAmount(expense?.amount ?? null);
    setDescription(expense?.description ?? '');
    setFile(null);
  }, [open, expense]);

  const save = useMutation({
    mutationFn: async () => {
      let receipt_path = expense?.receipt_path ?? null;
      if (file) {
        const ext = (file.name.split('.').pop() ?? 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
        const path = `${date.slice(0, 7)}/${crypto.randomUUID()}.${ext}`;
        const up = await supabase.storage.from('receipts').upload(path, file, { contentType: file.type || undefined });
        if (up.error) throw up.error;
        receipt_path = path;
      }
      const payload = { expense_date: date, category_id: categoryId, amount: Math.round(amount!), description: description.trim() || null, receipt_path };
      const res = expense
        ? await supabase.from('expenses').update(payload).eq('id', expense.id)
        : await supabase.from('expenses').insert({ ...payload, created_by: session!.user.id });
      if (res.error) throw res.error;
    },
    onSuccess: () => {
      toast(t('expenses.saved'));
      void qc.invalidateQueries({ queryKey: ['expenses'] });
      onClose();
    },
    onError: (e) => toast(errorMessage(e), 'error'),
  });

  const valid = !!date && !!categoryId && !!amount && amount > 0;
  return (
    <Modal open={open} onClose={onClose} title={expense ? t('expenses.edit') : t('expenses.add')}
      footer={<>
        <Button variant="secondary" onClick={onClose}>{t('common.cancel')}</Button>
        <Button onClick={() => save.mutate()} loading={save.isPending} disabled={!valid}>{t('common.save')}</Button>
      </>}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (valid) save.mutate(); }}>
        <div className="grid grid-cols-1 gap-3 min-[400px]:grid-cols-2">
          <Field label={t('common.date')}><Input type="date" value={date} max={yangonToday()} onChange={(e) => setDate(e.target.value)} required /></Field>
          <Field label={t('expenses.amount')}><NumberInput autoFocus value={amount} onChange={setAmount} /></Field>
        </div>
        <Field label={t('expenses.category')}>
          <Select value={categoryId ?? ''} onChange={(e) => setCategoryId(e.target.value ? Number(e.target.value) : null)} required>
            <option value="">—</option>
            {(cats.data ?? []).filter((c) => c.active || c.id === categoryId).map((c) => <option key={c.id} value={c.id}>{catName(c)}</option>)}
          </Select>
        </Field>
        <Field label={t('expenses.description')}><Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} /></Field>
        <Field label={<>{t('expenses.receipt')} <span className="text-slate-400">({t('common.optional')})</span></>}
          hint={expense?.receipt_path && !file ? '✓ ' + t('expenses.viewReceipt') : undefined}>
          <input type="file" accept="image/*,application/pdf" capture="environment" onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-2" />
        </Field>
        {amount != null && amount > 0 && <p className="text-sm text-slate-600">{formatMMK(amount)}</p>}
        <button type="submit" hidden />
      </form>
    </Modal>
  );
}
