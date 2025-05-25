
import { createI18nServer } from 'next-international/server';
import type { Locale } from './config';

export const { getI18n, getScopedI18n, getStaticParams, getCurrentLocale } = createI18nServer<
  typeof import('./en').default, Locale
>({
  en: () => import('./en'),
  zh: () => import('./zh'),
});
