import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { read } from 'xlsx';
import { Button, Modal, useToast } from '@/components/ui';
import { qk } from '@/hooks/data';
import { errorMessage } from '@/lib/errors';
import { formatMMK } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import { parseInventoryWorkbook, type ParsedWorkbook } from './excelParser';
import { importItems } from './importItems';

export function ImportDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const qc = useQueryClient();
  const [parsed, setParsed] = useState<ParsedWorkbook | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);

  async function onFile(file: File | undefined) {
    setParsed(null);
    setFileError(null);
    if (!file) return;
    try {
      setParsed(parseInventoryWorkbook(read(await file.arrayBuffer())));
    } catch (e) {
      setFileError(errorMessage(e));
    }
  }

  const run = useMutation({
    mutationFn: () => importItems(supabase, parsed!.items),
    onSuccess: (res) => {
      void qc.invalidateQueries({ queryKey: qk.items });
      if (res.errors.length) toast(res.errors.join('\n'), 'error');
      else {
        toast(t('inventory.importDone', { count: res.upserted }));
        close();
      }
    },
    onError: (e) => toast(errorMessage(e), 'error'),
  });

  function close() {
    setParsed(null);
    setFileError(null);
    onClose();
  }

  return (
    <Modal open={open} onClose={close} title={t('inventory.importTitle')} size="lg"
      footer={<>
        <Button variant="secondary" onClick={close}>{t('common.cancel')}</Button>
        <Button onClick={() => run.mutate()} loading={run.isPending} disabled={!parsed?.items.length}>
          {t('inventory.importRun', { count: parsed?.items.length ?? 0 })}
        </Button>
      </>}>
      <p className="mb-3 text-sm text-slate-600">{t('inventory.importHelp')}</p>
      <input type="file" accept=".xlsx,.xls" onChange={(e) => void onFile(e.target.files?.[0])}
        className="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-navy-700 file:px-4 file:py-2 file:text-white" />
      {fileError && <p className="mt-2 text-sm text-red-600">{fileError}</p>}
      {parsed && (
        <div className="mt-4 space-y-2 text-sm">
          <p className="font-semibold">{t('inventory.importPreview', { count: parsed.items.length })}</p>
          {parsed.goldPricePerKyat && <p className="text-slate-500">{t('inventory.importPriceNote', { price: formatMMK(parsed.goldPricePerKyat) })}</p>}
          {parsed.warnings.length > 0 && (
            <details className="rounded-lg bg-amber-50 p-2 text-amber-800" open>
              <summary>{t('inventory.importWarnings')} ({parsed.warnings.length})</summary>
              <ul className="mt-1 max-h-32 list-disc overflow-y-auto pl-5 text-xs">{parsed.warnings.map((w) => <li key={w}>{w}</li>)}</ul>
            </details>
          )}
          <div className="max-h-56 overflow-y-auto rounded-lg border border-slate-200">
            <table className="w-full text-xs">
              <tbody className="divide-y divide-slate-100">
                {parsed.items.slice(0, 200).map((i) => (
                  <tr key={i.code}><td className="px-2 py-1 font-semibold">{i.code}</td><td className="px-2 py-1">{i.name}</td><td className="px-2 py-1 text-slate-500">{i.sheet}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </Modal>
  );
}
