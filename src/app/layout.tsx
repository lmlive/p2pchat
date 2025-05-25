
import type {Metadata} from 'next';
import {Geist, Geist_Mono} from 'next/font/google';
import './globals.css';
import { I18nProviderClient } from '@/locales/client';
import { getCurrentLocale } from '@/locales/server';
import { defaultLocale, locales as supportedLocales } from '@/locales/config';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  title: 'BreezeChat',
  description: 'A simple PeerJS WebRTC chat application.',
};

export default async function RootLayout({
  children,
  params,
}: Readonly<{
  children: React.ReactNode;
  params: { locale: string };
}>) {
  let localeToUse = defaultLocale; // Initialize with defaultLocale

  if (params.locale && (supportedLocales as readonly string[]).includes(params.locale)) {
    localeToUse = params.locale;
  } else {
    // params.locale is not present or not supported, try getCurrentLocale
    console.warn(`params.locale ("${params.locale}") is not valid or supported. Attempting to use getCurrentLocale().`);
    try {
      const currentServerLocale = getCurrentLocale();
      // Check if currentServerLocale is a promise (it can be if called in certain contexts, though less common for App Router layouts post-middleware)
      const resolvedLocale = (currentServerLocale && typeof (currentServerLocale as any).then === 'function')
        ? await (currentServerLocale as Promise<string>)
        : currentServerLocale as string;

      if (resolvedLocale && (supportedLocales as readonly string[]).includes(resolvedLocale)) {
        localeToUse = resolvedLocale;
      } else {
        console.warn(`getCurrentLocale() returned "${resolvedLocale}", which is not a supported locale. Falling back to default locale "${defaultLocale}".`);
        localeToUse = defaultLocale; // Fallback to default if getCurrentLocale also fails
      }
    } catch (error) {
      console.error('Error resolving locale with getCurrentLocale():', error);
      localeToUse = defaultLocale; // Fallback to default on error
    }
  }

  // Final safety check: ensure localeToUse is always a supported locale
  if (!(supportedLocales as readonly string[]).includes(localeToUse)) {
    console.error(
      `Critical: Locale resolved to "${localeToUse}" which is not in supported locales [${supportedLocales.join(', ')}]. Forcing fallback to default locale "${defaultLocale}".`
    );
    localeToUse = defaultLocale;
  }

  return (
    <html lang={localeToUse}>
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
        <I18nProviderClient locale={localeToUse}>
          {children}
        </I18nProviderClient>
      </body>
    </html>
  );
}
