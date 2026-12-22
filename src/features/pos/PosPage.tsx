import { useMutation, useQueryClient } from '@tanstack/react-query';
import { clsx } from 'clsx';
import { Camera, Maximize2, Plus, ScanLine, ShoppingBag, Trash2, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/auth/AuthProvider';
import { Button, Card, ErrorBox, Field, Input, Loading, Modal, NumberInput, Select, useToast } from '@/components/ui';
import { qk, useCategories, useGoldPrice, useItems, usePricing, useSettings } from '@/hooks/data';
import { errorMessage } from '@/lib/errors';
import { catName, formatKPY, formatMMK } from '@/lib/format';
import { excelRound, withCartLabour } from '@/lib/pricing';
import { isDemo } from '@/demo/mode';
import { demoCreateSale } from '@/demo/store';
import { supabase } from '@/lib/supabase';
import { PAYMENT_METHODS, type Item, type PaymentMethod, type Sale } from '@/lib/types';
import { fetchSale } from '@/features/sales/api';
import { FitWidth, VoucherModal } from './VoucherModal';
import { VoucherPrint, type VoucherDraft } from './VoucherPrint';
import { CameraScanner } from './CameraScanner';
import { useBarcodeScanner } from './useBarcodeScanner';

const MAX_LIST = 120;

export function PosPage() {
  const { t } = useTranslation();
  const toast = useToast();
  const qc = useQueryClient();
  const { profile } = useAuth();
  const itemsQ = useItems();
  const cats = useCategories();
  const settings = useSettings();
  const [previewOpen, setPreviewOpen] = useState(false);
  const government = useGoldPrice('G');
  const governmentPrice = government.data?.price_per_kyat ?? null;
  const { goldPrice, priceOf, totalWeightOf, gpk, ready, error: pricingError } = usePricing();
  const scanRef = useRef<HTMLInputElement>(null);

  const [query, setQuery] = useState('');
  const [catId, setCatId] = useState<number | 'all'>('all');
  const [cart, setCart] = useState<string[]>([]);
  const [customer, setCustomer] = useState({ name: '', phone: '', address: '' });
  const [discount, setDiscount] = useState<number | null>(null);
  const [labourText, setLabourText] = useState<string | null>(null);
  const [payment, setPayment] = useState<PaymentMethod>('cash');
  const [note, setNote] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [lastSale, setLastSale] = useState<Sale | null>(null);
  const finePointer = useRef(typeof window !== 'undefined' && window.matchMedia('(pointer: fine)').matches);

  const inStock = useMemo(() => (itemsQ.data ?? []).filter((i) => i.status === 'in_stock'), [itemsQ.data]);
  const byId = useMemo(() => new Map(inStock.map((i) => [i.id, i])), [inStock]);
  const byCode = useMemo(() => new Map(inStock.map((i) => [i.code.trim().toUpperCase(), i])), [inStock]);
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
  const prevGold = useRef({ governmentPrice, goldPrice });
  useEffect(() => {
    const prev = prevGold.current;
    if (prev.goldPrice != null && prev.governmentPrice != null && cart.length
        && (goldPrice !== prev.goldPrice || governmentPrice !== prev.governmentPrice)) {
      setConfirming(false);
      toast(t('pos.priceChanged'), 'info');
    }
    prevGold.current = { governmentPrice, goldPrice };
  }, [governmentPrice, goldPrice, cart.length, t, toast]);

  const selected = cart.map((id) => byId.get(id)).filter((x): x is Item => !!x);
  const defaultLabour = selected.reduce((sum, item) => sum + item.labour_fee, 0);
  const labour = labourText && selected.length ? Number(labourText) : defaultLabour;
  const cartItems = withCartLabour(selected, labour);
  useEffect(() => {
    if (!cart.length) setLabourText(null);
  }, [cart.length]);
  const subtotal = cartItems.reduce((s, i) => s + (priceOf(i) ?? 0), 0);
  const disc = Math.min(Math.max(Math.round(discount ?? 0), 0), subtotal);
  const taxPct = Number(settings.data?.tax_percent ?? 0);
  const tax = excelRound(((subtotal - disc) * taxPct) / 100);
  const total = subtotal - disc + tax;
  const canCheckout = ready && government.isSuccess && governmentPrice != null && cartItems.length > 0 && goldPrice != null && (discount ?? 0) <= subtotal && Number.isSafeInteger(total);

  function add(item: Item) {
    if (cart.includes(item.id)) {
      toast(t('pos.alreadyInCart', { code: item.code }), 'info');
      return;
    }
    setCart((c) => c.includes(item.id) ? c : [...c, item.id]);
  }

  function scan(raw: string, silent = false) {
    const code = raw.trim().toUpperCase();
    const item = byCode.get(code);
    if (!item) {
      if (!silent) toast(t('pos.notFound', { code }), 'error');
      return;
    }
    add(item);
    setQuery('');
    if (finePointer.current) scanRef.current?.focus({ preventScroll: true });
  }

  useBarcodeScanner(scanRef, scan, itemsQ.isSuccess && !confirming && !lastSale && !cameraOpen && !cartOpen);

  function onScanKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.isDefaultPrevented() || e.nativeEvent.isComposing || (e.key !== 'Enter' && e.key !== 'Tab')) return;
    const code = e.currentTarget.value.trim().toUpperCase();
    if (!code || (e.key === 'Tab' && (e.shiftKey || !byCode.has(code)))) return;
    e.preventDefault();
    // Preserve Enter-to-pick for a unique manual search. Camera and background scans always match an exact code.
    const unique = filtered.length === 1 && query.trim().toUpperCase() === code ? filtered[0] : undefined;
    scan(byCode.has(code) ? code : unique?.code ?? code);
    e.currentTarget.select();
  }

  function reset() {
    setCart([]);
    setCustomer({ name: '', phone: '', address: '' });
    setDiscount(null);
    setLabourText(null);
    setPayment('cash');
    setNote('');
    setQuery('');
    scanRef.current?.focus();
  }

  const checkout = useMutation({
    mutationFn: async () => {
      const labourFees = labour === defaultLabour ? undefined
        : Object.fromEntries(cartItems.map((item) => [item.id, item.labour_fee]));
      if (isDemo()) {
        return demoCreateSale({
          labourFees,
          expectedGovernmentPrice: governmentPrice,
          itemIds: cart,
          customer,
          discount: Math.round(disc),
          payment,
          note: note || null,
          expectedTotal: total,
        });
      }
      const { data, error } = await supabase.rpc('create_sale', {
        p_labour_fees: labourFees,
        p_expected_government_price: governmentPrice,
        p_item_ids: cart,
        p_customer: customer,
        p_discount: Math.round(disc),
        p_payment_method: payment,
        p_note: note || null,
        p_expected_total: total,
      });
      if (error?.code === 'PGRST202' && labourFees) throw new Error(t('pos.labourUpdateRequired'));
      if (error) throw new Error(error.message);
      return fetchSale((data as Sale).id);
    },
    onSuccess: (sale) => {
      setConfirming(false);
      setCartOpen(false);
      setLastSale(sale);
      toast(t('pos.saleDone'));
      reset();
      void qc.invalidateQueries({ queryKey: qk.items });
      void qc.invalidateQueries({ queryKey: ['sales'] });
      void qc.invalidateQueries({ queryKey: ['dashboard'] });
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

  const draft: VoucherDraft = {
    status: 'draft', created_at: new Date().toISOString(), seller: profile,
    customer_name: customer.name, customer_phone: customer.phone, customer_address: customer.address,
    government_price_per_kyat: governmentPrice, grams_per_kyat: Number(gpk),
    total, payment_method: payment, note,
    sale_items: cartItems.map((item) => ({
      ...item, item_id: item.id, category_my: catById.get(item.category_id)?.name_my ?? '',
      total_weight_kyat: totalWeightOf(item),
    })).sort((a, b) => a.code.localeCompare(b.code)),
  };
  const preview = settings.data && ready && government.isSuccess && <VoucherPrint sale={draft} settings={settings.data} />;

  const cartCard = (
    <Card className="h-fit" title={<span className="flex items-center gap-2"><ShoppingBag className="h-5 w-5 text-gold-600" />{t('pos.cart')} ({cartItems.length})</span>}
      actions={cartItems.length > 0 && <Button variant="ghost" size="sm" onClick={reset}><Trash2 className="h-4 w-4" />{t('pos.clear')}</Button>}>
      <div className="divide-y divide-slate-100">
        {cartItems.length === 0 && <p className="p-6 text-center text-sm text-slate-500">{t('pos.emptyCart')}</p>}
        {cartItems.map((i) => (
          <div key={i.id} className="flex items-start gap-2 px-4 py-2">
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold"><span className="text-navy-700">{i.code}</span> · <span className="break-words">{i.name}</span></div>
              <div className="text-xs text-slate-500">{catName(catById.get(i.category_id))} · {formatKPY(totalWeightOf(i))}{i.labour_fee ? ` · ${t('item.labour')} ${formatMMK(i.labour_fee)}` : ''}</div>
            </div>
            <div className="shrink-0 text-right text-sm font-semibold tabular">{formatMMK(priceOf(i))}</div>
            <button onClick={() => setCart((c) => c.filter((x) => x !== i.id))} className="shrink-0 rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600" aria-label="Remove"><X className="h-4 w-4" /></button>
          </div>
        ))}
      </div>

      <div className="space-y-3 border-t border-slate-100 p-4">
        <div className="grid grid-cols-1 gap-2 min-[400px]:grid-cols-2">
          <Field label={t('pos.customerName')}><Input value={customer.name} onChange={(e) => setCustomer({ ...customer, name: e.target.value })} /></Field>
          <Field label={t('pos.customerPhone')}><Input inputMode="tel" value={customer.phone} onChange={(e) => setCustomer({ ...customer, phone: e.target.value })} /></Field>
        </div>
        <Field label={t('pos.customerAddress')}><Input value={customer.address} onChange={(e) => setCustomer({ ...customer, address: e.target.value })} /></Field>
        <div className="grid grid-cols-1 gap-2 min-[400px]:grid-cols-2">
          <Field label={`${t('item.labour')} (${t('unit.mmk')})`}>
            <Input aria-label={t('item.labour')} inputMode="numeric" className="tabular"
              disabled={!selected.length} value={labourText ?? String(defaultLabour)}
              placeholder={String(defaultLabour)} onFocus={(e) => e.currentTarget.select()}
              onBlur={() => { if (labourText === '') setLabourText(null); }}
              onChange={(e) => {
                const value = e.target.value.replace(/,/g, '');
                if (/^\d*$/.test(value) && Number.isSafeInteger(Number(value))) {
                  setLabourText(value ? String(Number(value)) : '');
                }
              }} />
          </Field>
          <Field label={t('pos.discount')}><NumberInput aria-label={t('pos.discount')} value={discount} onChange={setDiscount} /></Field>
        </div>
        <div className="grid grid-cols-1 gap-2 min-[400px]:grid-cols-2">
          <Field label={t('pos.payment')}>
            <Select value={payment} onChange={(e) => setPayment(e.target.value as PaymentMethod)}>
              {PAYMENT_METHODS.map((m) => <option key={m} value={m}>{t(`payment.${m}`)}</option>)}
            </Select>
          </Field>
          <Field label={t('common.note')}><Input value={note} onChange={(e) => setNote(e.target.value)} /></Field>
        </div>

        <dl className="space-y-1 rounded-lg bg-slate-50 p-3 text-sm">
          <Row label={t('pos.subtotal')} value={formatMMK(subtotal)} />
          {disc > 0 && <Row label={t('pos.discount')} value={`− ${formatMMK(disc)}`} />}
          {taxPct > 0 && <Row label={`${t('pos.tax')} (${taxPct}%)`} value={formatMMK(tax)} />}
          <div className="flex items-center justify-between gap-3 border-t border-slate-200 pt-2">
            <dt className="font-semibold">{t('pos.grandTotal')}</dt>
            <dd className="text-right text-xl font-bold text-navy-900 tabular">{formatMMK(total)}</dd>
          </div>
        </dl>
        {(discount ?? 0) > subtotal && <p className="text-xs text-red-600">{t('errors.BAD_DISCOUNT')}</p>}
        <Button variant="gold" size="lg" className="w-full" disabled={!canCheckout}
          onClick={() => setConfirming(true)}>
          {t('pos.checkout')}
        </Button>
        {pricingError && <ErrorBox error={pricingError} />}
        {ready && (goldPrice == null || governmentPrice == null) && <p className="text-xs text-red-600">
          {government.needsMigration ? t('gold.migrationRequired') : t('errors.NO_GOLD_PRICE')}
        </p>}
      </div>
    </Card>
  );

  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start lg:gap-4">
      {/* Item picker */}
      <div className="min-w-0 space-y-3 pb-24 lg:pb-0">
        <div className="relative">
          <ScanLine className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
          <Input ref={scanRef} autoFocus={finePointer.current} value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={onScanKey}
            autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="go"
            placeholder={t('pos.scanPlaceholder')} className="py-3 pl-10 pr-12 text-base" />
          <button type="button" aria-label={t('pos.camera')} title={t('pos.camera')} onClick={() => setCameraOpen(true)}
            className="absolute right-1 top-1/2 -translate-y-1/2 rounded-md bg-navy-50 p-2.5 text-navy-700 hover:bg-navy-100">
            <Camera className="h-5 w-5" />
          </button>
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
                <div className="truncate text-xs text-slate-500">{catName(catById.get(i.category_id))} · {formatKPY(totalWeightOf(i))}</div>
                <div className="mt-1 text-sm font-bold leading-tight text-navy-900 tabular sm:text-base">{formatMMK(priceOf(i))}</div>
              </button>
            );
          })}
        </div>
        {filtered.length > MAX_LIST && <p className="text-center text-xs text-slate-500">+{filtered.length - MAX_LIST} … {t('common.search')}</p>}
      </div>

      <div className={clsx('min-w-0 lg:sticky lg:top-0 lg:z-auto lg:block lg:max-h-[calc(100dvh-6rem)] lg:overflow-y-auto lg:bg-transparent lg:p-0', cartOpen ? 'fixed inset-0 z-40 overflow-y-auto overscroll-contain bg-slate-50 p-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))]' : 'hidden')}>
        <div className="mb-2 flex justify-end lg:hidden">
          <button type="button" onClick={() => setCartOpen(false)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-200" aria-label={t('common.close')}><X className="h-5 w-5" /></button>
        </div>
        {cartCard}
        {preview && <Card className="mt-3" title={t('pos.preview')} actions={
          <Button variant="secondary" size="sm" onClick={() => setPreviewOpen(true)}>
            <Maximize2 className="h-4 w-4" />{t('pos.expand')}
          </Button>
        }>
          <div className="p-2"><FitWidth>{preview}</FitWidth></div>
        </Card>}
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white px-3 pt-3 shadow-[0_-8px_24px_rgba(15,23,42,0.08)] pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden">
        <button type="button" onClick={() => setCartOpen(true)} className="flex w-full items-center justify-between gap-3 rounded-xl bg-navy-800 px-4 py-3 text-left text-white">
          <span className="flex min-w-0 items-center gap-2 font-semibold"><ShoppingBag className="h-5 w-5 shrink-0 text-gold-300" /><span className="truncate">{t('pos.cart')} ({cartItems.length})</span></span>
          <span className="shrink-0 font-bold text-gold-300 tabular">{formatMMK(total)}</span>
        </button>
      </div>

      {cameraOpen && <CameraScanner onClose={() => setCameraOpen(false)} onScan={(code) => { setCameraOpen(false); scan(code); }} />}
      <Modal open={previewOpen} onClose={() => setPreviewOpen(false)} title={t('pos.preview')} size="lg">
        <div className="min-w-[148mm]">{preview}</div>
      </Modal>
      <Modal open={confirming} onClose={() => setConfirming(false)} title={t('pos.checkout')} size="sm"
        footer={<>
          <Button variant="secondary" onClick={() => setConfirming(false)}>{t('common.cancel')}</Button>
          <Button variant="gold" autoFocus disabled={!canCheckout} loading={checkout.isPending} onClick={() => checkout.mutate()}>{t('common.confirm')}</Button>
        </>}>
        <p>{t('pos.confirmCheckout', { total: formatMMK(total) })}</p>
        <p className="mt-2 text-sm">{t('item.labour')} · {formatMMK(labour)}</p>
        <p className="mt-2 text-sm">{t('gold.G')} · {formatMMK(governmentPrice)}</p>
        <p className="mt-2 text-sm text-slate-500">{cartItems.map((i) => i.code).join(', ')} · {t(`payment.${payment}`)}</p>
      </Modal>

      <VoucherModal open={!!lastSale} sale={lastSale} onClose={() => { setLastSale(null); scanRef.current?.focus(); }} title={t('pos.saleDone')} />
    </div>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} className={clsx('max-w-full rounded-full px-3 py-1.5 text-sm font-medium transition-colors',
      active ? 'bg-navy-700 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100')}>
      {children}
    </button>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-slate-600">{label}</dt>
      <dd className="m-0 text-right tabular">{value}</dd>
    </div>
  );
}
