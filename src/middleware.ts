
import type { NextRequest } from 'next/server';
import { createI18nMiddleware } from 'next-international/middleware';
import { locales, defaultLocale } from './locales/config';

const I18nMiddleware = createI18nMiddleware({
  locales,
  defaultLocale,
  urlMappingStrategy: 'rewrite', // Changed from 'redirect' to 'rewrite'
});

export function middleware(request: NextRequest) {
  return I18nMiddleware(request);
}

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico|images).*)'],
};
