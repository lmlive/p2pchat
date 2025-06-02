// This file and its directory src/app/[locale] are no longer needed
// as multi-language support has been removed.
// Ideally, delete the src/app/[locale] directory.

import type React from 'react';

export async function generateStaticParams() {
  // Return an empty array to indicate no static pages should be generated for this path.
  return [];
}

export default function PlaceholderLocaleLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // This layout should just pass children through if this path is somehow accessed.
  return <>{children}</>;
}
