// This file is based on the original src/app/layout.tsx
// It now handles locale-specific setup.
import type { Metadata } from 'next'; // Can be re-declared or use root's
import { I18nProviderClient } from '@/locales/client';
import { defaultLocale, locales as supportedLocales, type Locale } from '@/locales/config';
import '../globals.css'; // Adjusted path for globals.css

// Fonts are typically loaded in the root layout, but if needed specifically here,
// ensure they are loaded correctly or rely on root layout's font variables.
// For simplicity, we assume font variables from the new root src/app/layout.tsx are available.

// Metadata can be more specific here if needed, or rely on root.
// export const metadata: Metadata = { ... };

export default async function LocaleLayout({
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
    localeToUse = defaultLocale;
  }

  if (!(supportedLocales as readonly string[]).includes(localeToUse)) {
    console.error(
      `Critical: Locale resolved to "${localeToUse}" which is not in supported locales [${supportedLocales.join(', ')}]. Forcing fallback to default locale "${defaultLocale}".`
    );
    localeToUse = defaultLocale;
  }

  return (
    // The <html> and <body> tags are now in the root layout (src/app/layout.tsx)
    // This component now assumes it's rendering inside the body.
    // We need to set the lang attribute on <html>, which is tricky if this isn't the true root.
    // For next-international, the I18nProviderClient is key here.
    // The actual <html lang=""> should be in the true root layout if possible,
    // or ensure this layout correctly influences it if it's nested.
    // For this structure, we'll assume the new root layout handles <html> and <body>,
    // and this layout provides the locale context.

    // To set lang attribute correctly with this structure, we'd pass localeToUse
    // up to the root layout, or the root layout itself determines it.
    // However, next-international's I18nProviderClient mainly cares about the context.
    // The `lang` attribute for SEO is best on the true root `<html>` tag.
    // The new minimal src/app/layout.tsx does not set lang dynamically yet.
    // This is a common challenge with nested layouts and dynamic lang.
    // For now, we focus on fixing the 404 by providing the I18n context.
    // A more advanced setup might involve a client component to update html lang.

    // Let's simplify and assume the new root layout takes care of <html> and <body>
    // and this layout just provides the context.
    // The `lang` attribute setting will be on the minimal root `src/app/layout.tsx`
    // but it will be static there, or require client-side update.
    // For now, this LocaleLayout itself won't render <html> or <body> tags.
    // It will just provide the I18n context for its children.

    // We need to ensure the HTML tag in the actual root layout gets the correct lang.
    // This structure with next-international usually implies the src/app/[locale]/layout.tsx
    // would indeed render the <html> tag with the dynamic lang.
    // Let's adjust src/app/layout.tsx to NOT render html/body, and this one WILL.

    <html lang={localeToUse}>
      {/* Body classes from original root layout are needed if fonts are here */}
      {/* className from original body: `${geistSans.variable} ${geistMono.variable} antialiased` */}
      {/* We assume the new src/app/layout.tsx handles this to avoid duplication or conflict */}
      <body>
        <I18nProviderClient locale={localeToUse}>
          {children}
        </I18nProviderClient>
      </body>
    </html>
  );
}
