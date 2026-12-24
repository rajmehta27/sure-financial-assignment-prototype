import type { NextConfig } from 'next';

const config: NextConfig = {
  transpilePackages: ['@scorepath/engine', '@scorepath/schemas'],
  poweredByHeader: false,
  distDir: process.env.NEXT_DIST_DIR ?? '.next',
  devIndicators: false,
  // Same-origin API calls keep the session cookie first-party.
  rewrites: async () => [
    {
      source: '/api/:path*',
      destination: `${process.env.API_URL ?? 'http://localhost:4000'}/:path*`,
    },
  ],
  headers: async () => [
    {
      source: '/:path*',
      headers: [
        {
          key: 'Content-Security-Policy',
          value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'",
        },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      ],
    },
  ],
};
export default config;
