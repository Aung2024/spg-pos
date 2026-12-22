import { Printer } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Loading, Modal, PrintPortal } from '@/components/ui';
import { useSettings } from '@/hooks/data';
import type { Sale } from '@/lib/types';
import { VoucherPrint } from './VoucherPrint';

export function VoucherModal({ sale, open, onClose, title, extraActions, children }: {
  sale: Sale | null; open: boolean; onClose: () => void; title?: ReactNode; extraActions?: ReactNode; children?: ReactNode;
}) {
  const { t } = useTranslation();
  const settings = useSettings();
  return (
    <Modal open={open} onClose={onClose} title={title ?? sale?.voucher_no} size="lg"
      footer={<>
        {extraActions}
        <Button variant="secondary" onClick={onClose}>{t('common.close')}</Button>
        <Button variant="gold" autoFocus onClick={() => window.print()} disabled={!sale || !settings.data}><Printer className="h-4 w-4" />{t('common.print')}</Button>
      </>}>
      {!sale || !settings.data ? <Loading /> : (
        <>
          <div className="overflow-hidden rounded-lg border border-slate-200 bg-slate-100 p-2">
            <FitWidth>
              <VoucherPrint sale={sale} settings={settings.data} className="shadow" />
            </FitWidth>
          </div>
          {children}
          <PrintPortal><VoucherPrint sale={sale} settings={settings.data} /></PrintPortal>
        </>
      )}
    </Modal>
  );
}

/** Shrinks the A5 voucher so the on-screen preview fits a phone. Printing stays full size. */
export function FitWidth({ children }: { children: ReactNode }) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ scale: 1, height: 0 });

  useEffect(() => {
    const o = outer.current;
    const i = inner.current;
    if (!o || !i) return;
    const update = () => {
      const design = i.offsetWidth;
      if (!design) return;
      const scale = Math.min(1, o.clientWidth / design);
      const height = i.offsetHeight * scale;
      setBox((prev) => (prev.scale === scale && prev.height === height ? prev : { scale, height }));
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(o);
    ro.observe(i);
    return () => ro.disconnect();
  }, []);

  return (
    <div ref={outer} className="w-full">
      <div className="overflow-hidden" style={{ height: box.height || undefined }}>
        <div ref={inner} className="w-[148mm] origin-top-left" style={{ transform: `scale(${box.scale})` }}>
          {children}
        </div>
      </div>
    </div>
  );
}
