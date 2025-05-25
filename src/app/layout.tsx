
import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import './globals.css';
import { getCurrentLocale } from '@/locales/server';
import { defaultLocale, locales as supportedLocales, type Locale } from '@/locales/config';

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
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Explicitly await getCurrentLocale() and validate its result.
  // Even if getCurrentLocale is typically synchronous in Server Components,
  // this guards against it unexpectedly returning a Promise as the error suggests.
  const resolvedLocaleString = await getCurrentLocale();

  let langAttributeValue: Locale = defaultLocale; // Default to defaultLocale

  if ((supportedLocales as readonly string[]).includes(resolvedLocaleString)) {
    langAttributeValue = resolvedLocaleString as Locale;
  } else {
    console.warn(
      `RootLayout: getCurrentLocale() resolved to an unsupported locale "${resolvedLocaleString}". Falling back to default locale "${defaultLocale}".`
    );
    // langAttributeValue remains defaultLocale
  }

  return (
    <html lang={langAttributeValue}>
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
        {children}
      </body>
    </html>
  );
}
