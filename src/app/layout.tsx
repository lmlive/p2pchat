
import type {Metadata} from 'next';
import {Geist, Geist_Mono} from 'next/font/google';
import './globals.css';
import { I18nProviderClient } from '@/locales/client';
import { getCurrentLocale } from '@/locales/server'; // For initial locale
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
  title: 'BreezeChat', // Updated title, can be localized if needed via generateMetadata
  description: 'A simple PeerJS WebRTC chat application.', // Updated description
};

export default async function RootLayout({ // Changed to async function
  children,
  params, // next-international adds params.locale
}: Readonly<{
  children: React.ReactNode;
  params: { locale: string };
}>) {
  let localeToUse: string;

  // Prefer params.locale if it's valid and supported
  if (params.locale && (supportedLocales as readonly string[]).includes(params.locale)) {
    localeToUse = params.locale;
  } else {
    // Fallback to getCurrentLocale()
    try {
      const rawLocaleValue = getCurrentLocale();

      // Check if rawLocaleValue is a promise (simple check for .then)
      if (rawLocaleValue && typeof (rawLocaleValue as any).then === 'function') {
        localeToUse = await (rawLocaleValue as Promise<string>);
      } else {
        localeToUse = rawLocaleValue as string;
      }
    } catch (error) {
      console.error('Error resolving locale with getCurrentLocale():', error);
      localeToUse = defaultLocale; // Fallback to default locale on error
    }
  }

  // Ensure the resolved locale is valid and supported, otherwise fallback to default
  if (!(supportedLocales as readonly string[]).includes(localeToUse)) {
    console.warn(
      `Resolved locale "${localeToUse}" is not in supported locales [${supportedLocales.join(', ')}]. Falling back to default locale "${defaultLocale}".`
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
