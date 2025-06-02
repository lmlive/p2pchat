// This file and its directory src/app/[locale] are no longer needed
// as multi-language support has been removed.
// Ideally, delete the src/app/[locale] directory.
// The following is a WORKAROUND if the directory cannot be deleted.

import type React from 'react';

export async function generateStaticParams() {
  // WORKAROUND: Return [{ locale: 'zh' }] to satisfy the build error.
  // This will generate a placeholder layout instance for this path.
  // The ideal is to return [] and delete this directory.
  return [{ locale: 'zh' }];
}

export default function PlaceholderLocaleLayout({
  children,
  params, // params will include { locale: 'zh' } due to generateStaticParams
}: {
  children: React.ReactNode;
  params: { locale: string };
}) {
  // This layout should just pass children through if this path is somehow accessed.
  return <>{children}</>;
}
