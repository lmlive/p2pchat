// This file and its directory src/app/[locale] are no longer needed
// as multi-language support has been removed.
// Ideally, delete the src/app/[locale] directory.

import type React from 'react';

export default function PlaceholderLocaleLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // This layout should just pass children through if this path is somehow accessed.
  return <>{children}</>;
}
