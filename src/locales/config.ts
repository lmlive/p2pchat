
export const locales = ['en', 'zh'] as const;
export const defaultLocale = 'zh'; // Changed default to Chinese
export type Locale = (typeof locales)[number];
