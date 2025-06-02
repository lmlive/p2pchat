// This file and its directory src/app/[locale] are no longer needed
// as multi-language support has been removed.
// Ideally, delete the src/app/[locale] directory.
// The following is a WORKAROUND if the directory cannot be deleted,
// to satisfy Next.js's static export requirements for dynamic segments.

export async function generateStaticParams() {
  // WORKAROUND: Return [{ locale: 'zh' }] to satisfy the build error.
  // This will generate a placeholder page for this path.
  // The ideal is to return [] and delete this directory.
  return [{ locale: 'zh' }];
}

export default function PlaceholderLocalePage() {
  // This page should ideally not be rendered.
  // If it is, it indicates a routing issue or that the [locale] directory still exists.
  return (
    <div>
      <p>This page (at `/[locale]/page.tsx`) is a placeholder and should not be active. Please remove the /src/app/[locale] directory if it still exists.</p>
    </div>
  );
}
