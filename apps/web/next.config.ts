import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@easy-developer/shared-types'],
};

export default nextConfig;
