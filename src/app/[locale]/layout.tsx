
// This file is responsible for providing the I18n context to pages within a locale.
// It should NOT render its own <html> or <body> tags.
import { I18nProviderClient } from '@/locales/client';
import { defaultLocale, locales as supportedLocales, type Locale } from '@/locales/config';
import '../globals.css'; // Adjusted path for globals.css

// Font definitions are handled by the root src/app/layout.tsx

export default function LocaleLayout({
  children,
  params,
}: Readonly<{
  children: React.ReactNode;
  params: { locale: string };
}>) {
  let localeToUse = defaultLocale;

  if (params.locale && (supportedLocales as readonly string[]).includes(params.locale)) {
    localeToUse = params.locale as Locale;
  } else {
    console.warn(
      `LocaleLayout: params.locale ("${params.locale}") is not valid or not provided. Falling back to default locale "${defaultLocale}".`
    );
    // Middleware should ensure params.locale is valid.
    // If it can be invalid, we default to defaultLocale.
    localeToUse = defaultLocale;
  }

  // Further ensure localeToUse is always one of the supported locales
  if (!(supportedLocales as readonly string[]).includes(localeToUse)) {
    console.error(
      `Critical: Locale resolved to "${localeToUse}" which is not in supported locales [${supportedLocales.join(', ')}]. Forcing fallback to default locale "${defaultLocale}".`
    );
    localeToUse = defaultLocale;
  }
  
  return (
    <I18nProviderClient locale={localeToUse} key={localeToUse}>
      {children}
    </I18nProviderClient>
  );
}
