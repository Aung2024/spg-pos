import { clsx } from 'clsx';
import { Download, Pencil, Plus, Upload } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/auth/AuthProvider';
import { Badge, Button, Card, Empty, ErrorBox, Input, Loading, PageHeader, Select } from '@/components/ui';
import { useCategories, useItems, usePricing } from '@/hooks/data';
import { catName, formatGrams, formatKPY, formatMMK, formatNumber } from '@/lib/format';
import { wastageKyat } from '@/lib/pricing';
import type { Item, ItemStatus } from '@/lib/types';
import { lazy, Suspense } from 'react';
const ImportDialog = lazy(() => import('./ImportDialog').then((m) => ({ default: m.ImportDialog })));
import { ItemFormDialog } from './ItemFormDialog';

const statusColor = { in_stock: 'green', sold: 'navy', removed: 'gray' } as const;

export function InventoryPage() {
  const { t } = useTranslation();
  const { hasRole } = useAuth();
  const isAdmin = hasRole('admin');
  const itemsQ = useItems();
  const cats = useCategories();
  const { priceOf, totalWeightOf, weightOf, goldPrice, gpk } = usePricing();

  const [catId, setCatId] = useState<number | 'all'>('all');
  const [status, setStatus] = useState<ItemStatus | 'all'>('in_stock');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Item | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  const catById = useMemo(() => new Map((cats.data ?? []).map((c) => [c.id, c])), [cats.data]);
  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (itemsQ.data ?? []).filter((i) =>
      (catId === 'all' || i.category_id === catId) && (status === 'all' || i.status === status)
      && (!q || i.code.toLowerCase().includes(q) || i.name.toLowerCase().includes(q)));
  }, [itemsQ.data, catId, status, search]);
  const value = rows.reduce((s, i) => s + (i.status === 'in_stock' ? priceOf(i) ?? 0 : 0), 0);
  const countIn = (id: number | 'all') => (itemsQ.data ?? []).filter((i) => (id === 'all' || i.category_id === id) && (status === 'all' || i.status === status)).length;

  if (itemsQ.isLoading) return <Loading />;
  if (itemsQ.error) return <ErrorBox error={itemsQ.error} onRetry={() => itemsQ.refetch()} />;

  return (
    <div>
      <PageHeader title={t('inventory.title')}>
        <Button variant="secondary" disabled={!goldPrice || !cats.data}
          onClick={() => void import('./exportExcel').then((m) => m.exportInventory(itemsQ.data ?? [], cats.data ?? [], goldPrice!, gpk))}>
          <Download className="h-4 w-4" />{t('common.export')}
        </Button>
        {isAdmin && <Button variant="secondary" onClick={() => setImportOpen(true)}><Upload className="h-4 w-4" />{t('inventory.import')}</Button>}
        {isAdmin && <Button onClick={() => { setEditing(null); setFormOpen(true); }}><Plus className="h-4 w-4" />{t('inventory.addItem')}</Button>}
      </PageHeader>

      <div className="mb-3 flex flex-wrap gap-1 border-b border-slate-200">
        {[{ id: 'all' as const, label: t('common.all') }, ...(cats.data ?? []).map((c) => ({ id: c.id, label: catName(c) }))].map((tab) => (
          <button key={tab.id} onClick={() => setCatId(tab.id)}
            className={clsx('-mb-px border-b-2 px-3 py-2 text-sm font-medium',
              catId === tab.id ? 'border-gold-500 text-navy-800' : 'border-transparent text-slate-500 hover:text-slate-700')}>
            {tab.label} <span className="text-xs text-slate-400">{countIn(tab.id)}</span>
          </button>
        ))}
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-3">
        <Input className="max-w-xs" placeholder={t('inventory.searchPlaceholder')} value={search} onChange={(e) => setSearch(e.target.value)} />
        <Select className="w-auto" value={status} onChange={(e) => setStatus(e.target.value as ItemStatus | 'all')}>
          <option value="all">{t('common.all')}</option>
          {(['in_stock', 'sold', 'removed'] as const).map((s) => <option key={s} value={s}>{t(`item.status.${s}`)}</option>)}
        </Select>
        <span className="text-sm text-slate-600">
          {t('inventory.itemsCount', { count: rows.length })} · {t('inventory.stockValue')}: <b className="tabular">{formatMMK(value)}</b>
        </span>
      </div>

      <Card>
        {rows.length === 0 ? <Empty /> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs text-slate-500">
                <tr>
                  <th className="px-3 py-2">{t('item.code')}</th>
                  <th className="px-3 py-2">{t('item.name')}</th>
                  <th className="px-3 py-2">{t('item.category')}</th>
                  <th className="px-3 py-2 text-center">{t('item.purity')}</th>
                  <th className="px-3 py-2">{t('item.weight')}</th>
                  <th className="px-3 py-2">{t('item.wastage')}</th>
                  <th className="px-3 py-2">{t('item.totalWeight')}</th>
                  <th className="px-3 py-2 text-right">{t('item.labour')}</th>
                  <th className="px-3 py-2 text-right">{t('item.price')}</th>
                  <th className="px-3 py-2">{t('common.status')}</th>
                  {isAdmin && <th className="px-3 py-2" />}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((i) => {
                  const w = weightOf(i);
                  return (
                    <tr key={i.id} className="hover:bg-slate-50">
                      <td className="whitespace-nowrap px-3 py-2 font-semibold text-navy-700">{i.code}</td>
                      <td className="px-3 py-2">{i.name}</td>
                      <td className="whitespace-nowrap px-3 py-2 text-slate-600">{catName(catById.get(i.category_id))}</td>
                      <td className="px-3 py-2 text-center">{formatNumber(i.purity)}</td>
                      <td className="whitespace-nowrap px-3 py-2">{formatKPY(w)}<span className="block text-xs text-slate-400">{formatGrams(w * gpk)}</span></td>
                      <td className="whitespace-nowrap px-3 py-2">{formatKPY(wastageKyat(i))}</td>
                      <td className="whitespace-nowrap px-3 py-2">{formatKPY(totalWeightOf(i))}</td>
                      <td className="px-3 py-2 text-right tabular">{i.labour_fee ? formatMMK(i.labour_fee, false) : '—'}</td>
                      <td className="whitespace-nowrap px-3 py-2 text-right font-semibold tabular">{formatMMK(priceOf(i))}</td>
                      <td className="px-3 py-2"><Badge color={statusColor[i.status]}>{t(`item.status.${i.status}`)}</Badge></td>
                      {isAdmin && (
                        <td className="px-3 py-2">
                          <Button variant="ghost" size="sm" onClick={() => { setEditing(i); setFormOpen(true); }} aria-label={t('common.edit')}><Pencil className="h-4 w-4" /></Button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {isAdmin && <ItemFormDialog open={formOpen} onClose={() => setFormOpen(false)} item={editing} defaultCategoryId={catId === 'all' ? undefined : catId} />}
      {isAdmin && importOpen && <Suspense fallback={null}><ImportDialog open={importOpen} onClose={() => setImportOpen(false)} /></Suspense>}
    </div>
  );
}
