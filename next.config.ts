import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // They load their own bundler and binaries at run time.
  serverExternalPackages: ['@remotion/bundler', '@remotion/renderer'],
};

export default nextConfig;
