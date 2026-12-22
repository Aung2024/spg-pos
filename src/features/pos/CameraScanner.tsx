import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal } from '@/components/ui';

export function CameraScanner({ onScan, onClose }: { onScan: (code: string) => void; onClose: () => void }) {
  const { t } = useTranslation();
  const video = useRef<HTMLVideoElement>(null);
  const [failed, setFailed] = useState(false);
  const submit = useEffectEvent(onScan);

  useEffect(() => {
    const preview = video.current!;
    let closed = false;
    let stream: MediaStream | undefined;
    let controls: { stop(): void } | undefined;
    function stop() {
      controls?.stop();
      stream?.getTracks().forEach((track) => track.stop());
      preview.srcObject = null;
    }
    async function start() {
      const { BrowserCodeReader } = await import('@zxing/browser');
      const { Code128Reader } = await import('@zxing/library');
      if (closed) return;
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } }, audio: false,
      });
      if (closed) return stop();
      const reader = new BrowserCodeReader(new Code128Reader());
      controls = await reader.decodeFromStream(stream, preview, (result) => {
        if (!closed && result) {
          closed = true;
          submit(result.getText());
        }
      });
      if (closed) stop();
    }
    start().catch(() => {
      stop();
      if (!closed) setFailed(true);
    });
    return () => { closed = true; stop(); };
  }, []);

  return (
    <Modal open title={t('pos.camera')} onClose={onClose}>
      {failed ? <p role="alert" className="text-sm text-red-700">{t('pos.cameraError')}</p> : <>
        <video ref={video} autoPlay muted playsInline className="aspect-video w-full rounded-lg bg-slate-900 object-contain" />
        <p className="mt-3 text-sm text-slate-600">{t('pos.cameraHint')}</p>
      </>}
    </Modal>
  );
}
