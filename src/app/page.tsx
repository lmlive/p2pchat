
// This is a placeholder root page.
// With i18n and middleware, users should be redirected/rewritten to /zh (or other locales)
// and the content from src/app/[locale]/page.tsx should be rendered.
// This file should ideally not be hit directly in a production build if middleware is correct.
// For static export, Next.js might still try to render a page for the root if not explicitly handled.

export default function RootFallbackPage() {
  return (
    <div style={{ padding: '20px', textAlign: 'center' }}>
      <h1>BreezeChat</h1>
      <p>Loading application...</p>
      <p>
        If you are seeing this page, it means you have accessed the root path.
        You should be automatically directed to the Chinese version of the site.
      </p>
      <p>
        Go to <a href="/zh">BreezeChat (Chinese)</a>.
      </p>
    </div>
  );
}
