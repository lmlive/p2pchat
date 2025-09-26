
import type {NextConfig} from 'next';

const nextConfig: NextConfig = {
  // Disabling static export as we are moving back to a standard Next.js app
  // output: 'export', 
  typescript: {
    ignoreBuildErrors: true,
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
};

export default nextConfig;
