/** Languages the UI can switch between. */
export type Locale = 'ja' | 'zh';

/** Display order of the language switch. */
export const LOCALES: readonly Locale[] = ['zh', 'ja'];

/** Short label of each language, used by the switch itself. */
export const LOCALE_LABELS: Record<Locale, string> = {
  ja: '日本語',
  zh: '中文',
};

/** BCP 47 tag of a locale, for `<html lang>` and number/date formatting. */
export const LOCALE_TAGS: Record<Locale, string> = { ja: 'ja-JP', zh: 'zh-CN' };
