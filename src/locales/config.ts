// This configuration is for a "Chinese only" setup.
// next-international hooks like useI18n will still work, but will always use Chinese translations.

export const locales = ['zh'] as const;
export const defaultLocale = 'zh';
export type Locale = (typeof locales)[number];

// If you were using dictionary files, you would typically define them here
// and load them in your I18nProvider. Since we're simplifying, ensure
// your I18nProviderClient in src/app/[locale]/layout.tsx
// is correctly loading the 'zh' dictionary if it's dynamic.
// For example:
/*
import type {AbstractIntlMessages} from 'next-intl';

export async function getMessages(locale: Locale): Promise<AbstractIntlMessages> {
  if (locale === 'zh') {
    return (await import('./dictionaries/zh.json')).default;
  }
  // Fallback or error for unsupported locales, though with locales = ['zh'], this shouldn't be hit.
  return (await import('./dictionaries/zh.json')).default;
}
*/
