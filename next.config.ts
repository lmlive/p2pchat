
import type {NextConfig} from 'next';

const nextConfig: NextConfig = {
  output: 'export', // Added for static site generation
  basePath: '/im',
  trailingSlash: true, // Ensures URLs end with a slash, e.g., /im/zh/
  typescript: {
    ignoreBuildErrors: true,
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'placehold.co',
        port: '',
        pathname: '/**',
      },
    ],
    unoptimized: true, // Required for static export with next/image
  },
};

export default nextConfig;
