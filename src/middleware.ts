
import type { NextRequest } from 'next/server';
import { createI18nMiddleware } from 'next-international/middleware';
import { locales, defaultLocale } from './locales/config';

const I18nMiddleware = createI18nMiddleware({
  locales, // Should be ['zh']
  defaultLocale, // Should be 'zh'
  urlMappingStrategy: 'redirect', // Changed from 'rewrite' to 'redirect'
});

export function middleware(request: NextRequest) {
  // The I18nMiddleware should handle requests to the basePath root
  // and redirect to the defaultLocale path.
  // e.g., /im/ -> /im/zh/
  return I18nMiddleware(request);
}

export const config = {
  // The matcher should operate on paths *after* the basePath is stripped by Next.js.
  // It matches '/' for requests to '/im/', '/foo' for requests to '/im/foo', etc.
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico|images).*)'],
};
