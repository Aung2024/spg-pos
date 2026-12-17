import { Printer } from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Modal, PrintPortal } from '@/components/ui';
import { useCategories, usePricing } from '@/hooks/data';
import { encodeCode128B } from '@/lib/code128';
import { catName, formatKPY, formatNumber } from '@/lib/format';
import type { Item } from '@/lib/types';

/** Code 128 barcode. Quiet zone is inside the viewBox so scaling cannot clip it. */
function Barcode({ value }: { value: string }) {
  const bits = encodeCode128B(value);
  if (!bits) return null;
  const quiet = 10;
  const height = 32;
  const width = bits.length + quiet * 2;
  let d = '';
  for (let i = 0; i < bits.length;) {
    if (bits[i] === '0') { i++; continue; }
    const start = i;
    while (i < bits.length && bits[i] === '1') i++;
    const x = quiet + start;
    d += `M${x} 0h${i - start}V${height}H${x}Z`;
  }
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="block h-auto w-full" role="img" aria-label={value} shapeRendering="crispEdges">
      <path d={d} fill="#000" />
    </svg>
  );
}

function LabelCard({ code, name, detail }: { code: string; name: string; detail: string }) {
  return (
    <article className="box-border w-1/2 break-inside-avoid p-[1mm]">
      <div className="border border-dashed border-slate-400 bg-white px-[2mm] py-[1.5mm] text-black">
        <Barcode value={code} />
        <div className="mt-0.5 text-center text-[13px] font-bold leading-tight tracking-wide">{code}</div>
        <div className="truncate text-center text-[10px] leading-tight">{name || '—'}</div>
        <div className="text-center text-[10px] leading-tight">{detail}</div>
      </div>
    </article>
  );
}

export function LabelPrintDialog({ items, onClose }: { items: Item[]; onClose: () => void }) {
  const { t } = useTranslation();
  const cats = useCategories();
  const { weightOf } = usePricing();
  const catById = useMemo(() => new Map((cats.data ?? []).map((c) => [c.id, c])), [cats.data]);

  const labels = items.map((item) => ({
    id: item.id,
    code: item.code,
    name: item.name || catName(catById.get(item.category_id)),
    detail: `${formatKPY(weightOf(item))} · ${formatNumber(item.purity)} ${t('item.purity')}`,
  }));
  const sheet = () => (
    <div className="flex flex-wrap">
      {labels.map(({ id, ...label }) => <LabelCard key={id} {...label} />)}
    </div>
  );

  return (
    <Modal open onClose={onClose} title={t('inventory.printLabels')} size="lg"
      footer={<>
        <Button variant="secondary" onClick={onClose}>{t('common.close')}</Button>
        <Button variant="gold" autoFocus onClick={() => window.print()}><Printer className="h-4 w-4" />{t('common.print')}</Button>
      </>}>
      <p className="mb-3 text-sm text-slate-600">{t('inventory.printLabelsHelp', { count: items.length })}</p>
      {sheet()}
      <PrintPortal>{sheet()}</PrintPortal>
    </Modal>
  );
}
