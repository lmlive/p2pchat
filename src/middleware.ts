// This file can be used for middleware, for example, for internationalization.
// For now, it is a no-op but kept for future use.

// import type { NextRequest } from 'next/server';
// import { createI18nMiddleware } from 'next-international/middleware';
// import { locales, defaultLocale } from './locales/config';

// const I18nMiddleware = createI18nMiddleware({
//   locales: ['zh'], // Example
//   defaultLocale: 'zh',
//   urlMappingStrategy: 'redirect',
// });

export function middleware(request: any) {
  // return I18nMiddleware(request);
  return undefined;
}

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico|images).*)'],
};
