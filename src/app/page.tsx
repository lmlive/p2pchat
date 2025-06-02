
import Head from 'next/head';

// This page serves as the entry point for the basePath /im/
// It will perform an automatic client-side redirect to the default Chinese locale /im/zh/
// This is a workaround for not being able to use middleware with "output: export".

export default function RootRedirectPage() {
  return (
    <>
      <Head>
        <meta http-equiv="refresh" content="0;url=zh/" />
        <title>BreezeChat - Loading...</title>
      </Head>
      <div style={{ padding: '20px', textAlign: 'center', fontFamily: 'sans-serif' }}>
        <h1>BreezeChat</h1>
        <p>Loading application...</p>
        <p>
          Redirecting to the Chinese version of the site. If you are not redirected automatically,
          please <a href="zh/">click here</a>.
        </p>
      </div>
    </>
  );
}
