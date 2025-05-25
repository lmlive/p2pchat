
import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import './globals.css';
import { getCurrentLocale } from '@/locales/server'; // Import server-side locale getter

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

export default async function RootLayout({ // Make it async
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = getCurrentLocale(); // Get locale for the lang attribute

  return (
    <html lang={locale}> {/* Set lang attribute here */}
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
        {children} {/* Children will include [locale]/layout.tsx which provides I18n context */}
      </body>
    </html>
  );
}
