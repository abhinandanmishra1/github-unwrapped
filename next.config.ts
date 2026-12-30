import type { NextConfig } from 'next';
import { PHASE_DEVELOPMENT_SERVER } from 'next/constants';

/** Exported as plain files; the Worker in worker/ answers what files cannot. */
const site: NextConfig = {
  output: 'export',
  // Joined modules would put a copy of the video encoder's library into each part that uses it, and it has to be one.
  experimental: { turbopackScopeHoisting: false },
};

/** While developing, Next.js serves the pages and passes lookups on to `wrangler dev`. */
const development: NextConfig = {
  rewrites: async () => [
    { source: '/u/:name', destination: '/u' },
    { source: '/vs/:a/:b', destination: '/vs' },
    { source: '/api/:path*', destination: 'http://localhost:8787/api/:path*' },
  ],
};

export default (phase: string): NextConfig => (phase === PHASE_DEVELOPMENT_SERVER ? development : site);
