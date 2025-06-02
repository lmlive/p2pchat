
// @ts-nocheck
// Middleware is not compatible with "output: export".
// This file is intentionally left with a no-op middleware function
// and an empty config to prevent Next.js errors during static export.

// import type { NextRequest } from 'next/server';
// import { createI18nMiddleware } from 'next-international/middleware';
// import { locales, defaultLocale } from './locales/config'; // This import would fail if locales/config.ts is removed

// const I18nMiddleware = createI18nMiddleware({
//   locales: ['zh'], // Example, should be from config
//   defaultLocale: 'zh', // Example
//   urlMappingStrategy: 'redirect',
// });

export function middleware(request: any) {
  // No-op
  // return I18nMiddleware(request);
  return undefined;
}

export const config = {
  // Matcher is removed to prevent middleware from running
  // matcher: ['/((?!api|_next/static|_next/image|favicon.ico|images).*)'],
};
