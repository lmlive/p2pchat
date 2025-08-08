
import type {NextConfig} from 'next';

const nextConfig: NextConfig = {
  // Tauri and static export are not compatible, so we disable it.
  // output: 'export', 
  // basePath: '/im',
  // trailingSlash: true,
  typescript: {
    ignoreBuildErrors: true,
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  images: {
    unoptimized: true, // Required for static export with next/image, good for Tauri too.
  },
};

export default nextConfig;
