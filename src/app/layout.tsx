
import type {Metadata} from 'next';
import {Geist, Geist_Mono} from 'next/font/google';
import './globals.css';
import { I18nProviderClient } from '@/locales/client';
import { getCurrentLocale } from '@/locales/server'; // For initial locale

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

export default function RootLayout({
  children,
  params, // next-international adds params.locale
}: Readonly<{
  children: React.ReactNode;
  params: { locale: string };
}>) {
  const locale = params.locale || getCurrentLocale(); // Fallback if locale not in params yet

  return (
    <html lang={locale}>
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
        <I18nProviderClient locale={locale}>
          {children}
        </I18nProviderClient>
      </body>
    </html>
  );
}
