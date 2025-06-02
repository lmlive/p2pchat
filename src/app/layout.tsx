
import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import './globals.css';
import { defaultLocale, locales as supportedLocales, type Locale } from '@/locales/config'; // Keep imports for validation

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
  // Since we are defaulting to Chinese and removing user switching,
  // we can directly set the lang attribute to 'zh'.
  // Or, more robustly, use the defaultLocale from config.
  const langAttributeValue: Locale = defaultLocale; // This will be 'zh'

  return (
    <html lang={langAttributeValue}>
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
        {children}
      </body>
    </html>
  );
}
