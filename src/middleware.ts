
import type { NextRequest } from 'next/server';

export function middleware(request: NextRequest) {
  // No-op middleware since i18n is removed
  return;
}

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico|images).*)'],
};
