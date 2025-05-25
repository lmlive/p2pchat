
'use client';

import { createI18nClient } from 'next-international/client';
import type { Locale } from './config';

export const { useI18n, useScopedI18n, I18nProviderClient, useChangeLocale, useCurrentLocale } = createI18nClient<
  typeof import('./en').default
>({
  en: () => import('./en'),
  zh: () => import('./zh'),
});
