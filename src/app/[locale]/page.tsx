// This file and its directory src/app/[locale] are no longer needed
// as multi-language support has been removed.
// Ideally, delete the src/app/[locale] directory.
// The following is a workaround if the directory cannot be deleted,
// to satisfy Next.js's static export requirements for dynamic segments.

export async function generateStaticParams() {
  // Return an empty array to indicate no static pages should be generated for this path.
  return [];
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
