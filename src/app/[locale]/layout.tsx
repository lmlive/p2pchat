
// This file is responsible for providing the I18n context to pages within a locale.
// It should NOT render its own <html> or <body> tags.
import { I18nProviderClient } from '@/locales/client';
import { defaultLocale, locales as supportedLocales, type Locale } from '@/locales/config';
import '../globals.css'; // Adjusted path for globals.css

// Font definitions are handled by the root src/app/layout.tsx

// For static export, we need to tell Next.js which locales to generate.
// Since we are defaulting to Chinese, we'll generate 'zh'.
export async function generateStaticParams() {
  return [{ locale: 'zh' }];
  // If you wanted to generate all supported locales (even if UI only shows one):
  // return (supportedLocales as readonly string[]).map((locale) => ({ locale }));
}

export default function LocaleLayout({
  children,
  params,
}: Readonly<{
  children: React.ReactNode;
  params: { locale: string };
}>) {
  // With defaultLocale being 'zh', and generateStaticParams only providing 'zh',
  // params.locale should always be 'zh' in a static export.
  // The I18nProviderClient will then use Chinese translations.
  let localeToUse = defaultLocale; // defaultLocale is 'zh'

  if (params.locale && (supportedLocales as readonly string[]).includes(params.locale)) {
    localeToUse = params.locale as Locale;
  } else {
    console.warn(
      `LocaleLayout: params.locale ("${params.locale}") is not valid or not provided. Falling back to default locale "${defaultLocale}".`
    );
    // Fallback to defaultLocale, which is 'zh'
    localeToUse = defaultLocale;
  }

  // Final check to ensure localeToUse is valid, should always pick 'zh' now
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
