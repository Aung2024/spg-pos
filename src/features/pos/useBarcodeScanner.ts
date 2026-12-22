import { useEffect, useEffectEvent, type RefObject } from 'react';

/** Keyboard scanners type a rapid burst. Leave form fields and ordinary keyboard navigation alone. */
export function useBarcodeScanner(
  field: RefObject<HTMLInputElement | null>,
  onScan: (code: string, silent?: boolean) => void,
  enabled: boolean,
) {
  const submit = useEffectEvent(onScan);
  useEffect(() => {
    if (!enabled) return;
    let buffer = '';
    let lastKey = 0;
    let source: EventTarget | null;
    let timer: number | undefined;
    function clear() {
      window.clearTimeout(timer);
      buffer = '';
    }
    function keydown(event: KeyboardEvent) {
      const target = event.target;
      const inSearch = target === field.current;
      if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.altKey || event.metaKey
          || document.querySelector('[role="dialog"]')
          || (!inSearch && target instanceof HTMLElement && (target.isContentEditable || target.closest('input,textarea,select')))) {
        clear();
        return;
      }
      if (event.key === 'Shift') return;
      if (target !== source || event.timeStamp - lastKey > 80) clear();
      source = target;
      lastKey = event.timeStamp;
      if (event.key === 'Enter' || event.key === 'Tab') {
        // The search field handles manual input and short codes itself.
        if (!inSearch && buffer.length >= 4) {
          event.preventDefault();
          submit(buffer);
        }
        clear();
        return;
      }
      if (event.key.length !== 1 || event.repeat) return clear();
      buffer += event.key;
      window.clearTimeout(timer);
      // Some scanners have no suffix. Only auto-submit exact, rapid scans.
      timer = window.setTimeout(() => {
        if (buffer.length >= 4 && document.activeElement === source && !document.querySelector('[role="dialog"]')
            && (!inSearch || field.current?.value === buffer)) submit(buffer, true);
        clear();
      }, 140);
    }
    window.addEventListener('keydown', keydown);
    return () => {
      clear();
      window.removeEventListener('keydown', keydown);
    };
  }, [enabled, field]);
}
