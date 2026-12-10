import i18n from './i18n';

const CODES = ['ITEM_NOT_AVAILABLE', 'PRICE_CHANGED', 'EMPTY_CART', 'NO_GOLD_PRICE', 'BAD_DISCOUNT', 'FORBIDDEN',
  'REASON_REQUIRED', 'NOT_FOUND', 'LAST_ADMIN'] as const;

/** Turns database error codes raised by our SQL functions into friendly, translated messages. */
export function errorMessage(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  for (const code of CODES) if (msg.includes(code)) return i18n.t(`errors.${code}`);
  if (/duplicate key.*code/i.test(msg)) return i18n.t('errors.DUPLICATE_CODE');
  if (/Invalid login credentials/i.test(msg)) return i18n.t('errors.BAD_LOGIN');
  if (/row-level security|permission denied/i.test(msg)) return i18n.t('errors.FORBIDDEN');
  if (/Failed to fetch|NetworkError/i.test(msg)) return i18n.t('errors.NETWORK');
  return msg;
}
