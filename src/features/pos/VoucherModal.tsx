import { Printer } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Loading, Modal, PrintPortal } from '@/components/ui';
import { useSettings } from '@/hooks/data';
import type { Sale } from '@/lib/types';
import { VoucherPrint } from './VoucherPrint';

export function VoucherModal({ sale, open, onClose, title, extraActions }: {
  sale: Sale | null; open: boolean; onClose: () => void; title?: ReactNode; extraActions?: ReactNode;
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
          <div className="overflow-x-auto rounded-lg border border-slate-200 bg-slate-100 p-2">
            <VoucherPrint sale={sale} settings={settings.data} className="shadow" />
          </div>
          <PrintPortal><VoucherPrint sale={sale} settings={settings.data} /></PrintPortal>
        </>
      )}
    </Modal>
  );
}
