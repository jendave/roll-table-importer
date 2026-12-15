import CONSTANTS from './constants';

/** Prefixes a key with the module's namespace in lang/en.json, e.g. "Dialog.Title". */
export const i18nKey = (key: string): string => `${CONSTANTS.module.name}.${key}`;

/**
 * Translates one of the module's strings. Pass `data` for strings with placeholders such as
 * "{count}". Only call this after Foundry has loaded translations (after the `init` hook).
 */
export function t(key: string, data?: Record<string, string | number>): string {
  const i18n = (game as Game).i18n;
  // Before translations load, show the key rather than throwing.
  if (!i18n) return i18nKey(key);
  if (!data) return i18n.localize(i18nKey(key));
  const values = Object.fromEntries(Object.entries(data).map(([k, v]) => [k, String(v)]));
  return i18n.format(i18nKey(key), values);
}
