import { useMutation, useQueryClient } from '@tanstack/react-query';
import { clsx } from 'clsx';
import { Plus, ScanLine, ShoppingBag, Trash2, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Card, ErrorBox, Field, Input, Loading, Modal, NumberInput, Select, useToast } from '@/components/ui';
import { qk, useCategories, useItems, usePricing, useSettings } from '@/hooks/data';
import { errorMessage } from '@/lib/errors';
import { catName, formatKPY, formatMMK } from '@/lib/format';
import { excelRound } from '@/lib/pricing';
import { isDemo } from '@/demo/mode';
import { demoCreateSale } from '@/demo/store';
import { supabase } from '@/lib/supabase';
import { PAYMENT_METHODS, type Item, type PaymentMethod, type Sale } from '@/lib/types';
import { fetchSale } from '@/features/sales/api';
import { VoucherModal } from './VoucherModal';

const MAX_LIST = 120;

export function PosPage() {
  const { t } = useTranslation();
  const toast = useToast();
  const qc = useQueryClient();
  const itemsQ = useItems();
  const cats = useCategories();
  const settings = useSettings();
  const { goldPrice, priceOf, totalWeightOf } = usePricing();
  const scanRef = useRef<HTMLInputElement>(null);

  const [query, setQuery] = useState('');
  const [catId, setCatId] = useState<number | 'all'>('all');
  const [cart, setCart] = useState<string[]>([]);
  const [customer, setCustomer] = useState({ name: '', phone: '', address: '' });
  const [discount, setDiscount] = useState<number | null>(null);
  const [payment, setPayment] = useState<PaymentMethod>('cash');
  const [note, setNote] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [lastSale, setLastSale] = useState<Sale | null>(null);

  const inStock = useMemo(() => (itemsQ.data ?? []).filter((i) => i.status === 'in_stock'), [itemsQ.data]);
  const byId = useMemo(() => new Map(inStock.map((i) => [i.id, i])), [inStock]);
  const byCode = useMemo(() => new Map(inStock.map((i) => [i.code, i])), [inStock]);
  const catById = useMemo(() => new Map((cats.data ?? []).map((c) => [c.id, c])), [cats.data]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return inStock.filter((i) => (catId === 'all' || i.category_id === catId) && (!q || i.code.toLowerCase().includes(q) || i.name.toLowerCase().includes(q)));
  }, [inStock, query, catId]);

  // Drop cart lines that are no longer available (sold elsewhere / removed).
  useEffect(() => {
    if (itemsQ.isSuccess) setCart((c) => c.filter((id) => byId.has(id)));
  }, [byId, itemsQ.isSuccess]);

  // Tell the cashier when the gold price moves under an open cart.
  const prevGold = useRef(goldPrice);
  useEffect(() => {
    if (prevGold.current != null && goldPrice != null && goldPrice !== prevGold.current && cart.length) toast(t('pos.priceChanged'), 'info');
    prevGold.current = goldPrice;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [goldPrice]);

  const cartItems = cart.map((id) => byId.get(id)).filter((x): x is Item => !!x);
  const subtotal = cartItems.reduce((s, i) => s + (priceOf(i) ?? 0), 0);
  const disc = Math.min(Math.max(discount ?? 0, 0), subtotal);
  const taxPct = Number(settings.data?.tax_percent ?? 0);
  const tax = excelRound(((subtotal - disc) * taxPct) / 100);
  const total = subtotal - disc + tax;

  function add(item: Item) {
    if (cart.includes(item.id)) {
      toast(t('pos.alreadyInCart', { code: item.code }), 'info');
      return;
    }
    setCart((c) => [...c, item.id]);
  }

  function onScanKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const code = query.trim().toUpperCase();
    if (!code) return;
    const exact = byCode.get(code);
    const pick = exact ?? (filtered.length === 1 ? filtered[0] : null);
    if (pick) {
      add(pick);
      setQuery('');
    } else {
      toast(t('pos.notFound', { code }), 'error');
    }
  }

  function reset() {
    setCart([]);
    setCustomer({ name: '', phone: '', address: '' });
    setDiscount(null);
    setPayment('cash');
    setNote('');
    setQuery('');
    scanRef.current?.focus();
  }

  const checkout = useMutation({
    mutationFn: async () => {
      if (isDemo()) {
        return demoCreateSale({
          itemIds: cart,
          customer,
          discount: Math.round(disc),
          payment,
          note: note || null,
          expectedTotal: total,
        });
      }
      const { data, error } = await supabase.rpc('create_sale', {
        p_item_ids: cart,
        p_customer: customer,
        p_discount: Math.round(disc),
        p_payment_method: payment,
        p_note: note || null,
        p_expected_total: total,
      });
      if (error) throw error;
      return fetchSale((data as Sale).id);
    },
    onSuccess: (sale) => {
      setConfirming(false);
      setLastSale(sale);
      toast(t('pos.saleDone'));
      reset();
      void qc.invalidateQueries({ queryKey: qk.items });
    },
    onError: (e) => {
      setConfirming(false);
      toast(errorMessage(e), 'error');
      void qc.invalidateQueries({ queryKey: qk.items });
      void qc.invalidateQueries({ queryKey: qk.gold });
    },
  });

  if (itemsQ.isLoading) return <Loading />;
  if (itemsQ.error) return <ErrorBox error={itemsQ.error} onRetry={() => itemsQ.refetch()} />;

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_400px]">
      {/* Item picker */}
      <div className="min-w-0 space-y-3">
        <div className="relative">
          <ScanLine className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
          <Input ref={scanRef} autoFocus value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={onScanKey}
            placeholder={t('pos.scanPlaceholder')} className="py-3 pl-10 text-base" />
        </div>
        <div className="flex flex-wrap gap-2">
          <Chip active={catId === 'all'} onClick={() => setCatId('all')}>{t('common.all')} ({inStock.length})</Chip>
          {(cats.data ?? []).map((c) => (
            <Chip key={c.id} active={catId === c.id} onClick={() => setCatId(c.id)}>
              {catName(c)} ({inStock.filter((i) => i.category_id === c.id).length})
            </Chip>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
          {filtered.slice(0, MAX_LIST).map((i) => {
            const inCart = cart.includes(i.id);
            return (
              <button key={i.id} onClick={() => add(i)} disabled={inCart}
                className={clsx('rounded-xl border bg-white p-3 text-left shadow-sm transition hover:border-gold-400 hover:shadow',
                  inCart ? 'border-gold-400 bg-gold-50 opacity-60' : 'border-slate-200')}>
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-bold text-navy-700">{i.code}</span>
                  {inCart ? <ShoppingBag className="h-4 w-4 text-gold-600" /> : <Plus className="h-4 w-4 text-slate-300" />}
                </div>
                <div className="truncate text-sm font-medium">{i.name || catName(catById.get(i.category_id))}</div>
                <div className="text-xs text-slate-500">{catName(catById.get(i.category_id))} · {formatKPY(totalWeightOf(i))}</div>
                <div className="mt-1 font-bold text-navy-900 tabular">{formatMMK(priceOf(i))}</div>
              </button>
            );
          })}
        </div>
        {filtered.length > MAX_LIST && <p className="text-center text-xs text-slate-500">+{filtered.length - MAX_LIST} … {t('common.search')}</p>}
      </div>

      {/* Cart */}
      <Card className="h-fit lg:sticky lg:top-0" title={<span className="flex items-center gap-2"><ShoppingBag className="h-5 w-5 text-gold-600" />{t('pos.cart')} ({cartItems.length})</span>}
        actions={cartItems.length > 0 && <Button variant="ghost" size="sm" onClick={reset}><Trash2 className="h-4 w-4" />{t('pos.clear')}</Button>}>
        <div className="divide-y divide-slate-100">
          {cartItems.length === 0 && <p className="p-6 text-center text-sm text-slate-500">{t('pos.emptyCart')}</p>}
          {cartItems.map((i) => (
            <div key={i.id} className="flex items-start gap-2 px-4 py-2">
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold"><span className="text-navy-700">{i.code}</span> · {i.name}</div>
                <div className="text-xs text-slate-500">{catName(catById.get(i.category_id))} · {formatKPY(totalWeightOf(i))}{i.labour_fee ? ` · ${t('item.labour')} ${formatMMK(i.labour_fee)}` : ''}</div>
              </div>
              <div className="text-right text-sm font-semibold tabular">{formatMMK(priceOf(i))}</div>
              <button onClick={() => setCart((c) => c.filter((x) => x !== i.id))} className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600" aria-label="Remove"><X className="h-4 w-4" /></button>
            </div>
          ))}
        </div>

        <div className="space-y-3 border-t border-slate-100 p-4">
          <div className="grid grid-cols-2 gap-2">
            <Field label={t('pos.customerName')}><Input value={customer.name} onChange={(e) => setCustomer({ ...customer, name: e.target.value })} /></Field>
            <Field label={t('pos.customerPhone')}><Input inputMode="tel" value={customer.phone} onChange={(e) => setCustomer({ ...customer, phone: e.target.value })} /></Field>
          </div>
          <Field label={t('pos.customerAddress')}><Input value={customer.address} onChange={(e) => setCustomer({ ...customer, address: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label={t('pos.discount')}><NumberInput value={discount} onChange={setDiscount} /></Field>
            <Field label={t('pos.payment')}>
              <Select value={payment} onChange={(e) => setPayment(e.target.value as PaymentMethod)}>
                {PAYMENT_METHODS.map((m) => <option key={m} value={m}>{t(`payment.${m}`)}</option>)}
              </Select>
            </Field>
          </div>
          <Field label={t('common.note')}><Input value={note} onChange={(e) => setNote(e.target.value)} /></Field>

          <dl className="space-y-1 rounded-lg bg-slate-50 p-3 text-sm">
            <Row label={t('pos.subtotal')} value={formatMMK(subtotal)} />
            {disc > 0 && <Row label={t('pos.discount')} value={`− ${formatMMK(disc)}`} />}
            {taxPct > 0 && <Row label={`${t('pos.tax')} (${taxPct}%)`} value={formatMMK(tax)} />}
            <div className="flex items-center justify-between border-t border-slate-200 pt-2">
              <dt className="font-semibold">{t('pos.grandTotal')}</dt>
              <dd className="text-xl font-bold text-navy-900 tabular">{formatMMK(total)}</dd>
            </div>
          </dl>
          {(discount ?? 0) > subtotal && <p className="text-xs text-red-600">{t('errors.BAD_DISCOUNT')}</p>}
          <Button variant="gold" size="lg" className="w-full" disabled={!cartItems.length || goldPrice == null || (discount ?? 0) > subtotal}
            onClick={() => setConfirming(true)}>
            {t('pos.checkout')}
          </Button>
          {goldPrice == null && <p className="text-xs text-red-600">{t('errors.NO_GOLD_PRICE')}</p>}
        </div>
      </Card>

      <Modal open={confirming} onClose={() => setConfirming(false)} title={t('pos.checkout')} size="sm"
        footer={<>
          <Button variant="secondary" onClick={() => setConfirming(false)}>{t('common.cancel')}</Button>
          <Button variant="gold" autoFocus loading={checkout.isPending} onClick={() => checkout.mutate()}>{t('common.confirm')}</Button>
        </>}>
        <p>{t('pos.confirmCheckout', { total: formatMMK(total) })}</p>
        <p className="mt-2 text-sm text-slate-500">{cartItems.map((i) => i.code).join(', ')} · {t(`payment.${payment}`)}</p>
      </Modal>

      <VoucherModal open={!!lastSale} sale={lastSale} onClose={() => { setLastSale(null); scanRef.current?.focus(); }} title={t('pos.saleDone')} />
    </div>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} className={clsx('rounded-full px-3 py-1 text-sm font-medium transition-colors',
      active ? 'bg-navy-700 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100')}>
      {children}
    </button>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <dt className="text-slate-600">{label}</dt>
      <dd className="tabular">{value}</dd>
    </div>
  );
}
