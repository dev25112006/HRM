import type { NextConfig } from 'next';
import { PHASE_DEVELOPMENT_SERVER } from 'next/constants';
import path from 'node:path';

const nextConfig = (phase: string): NextConfig => {
  if (phase !== PHASE_DEVELOPMENT_SERVER) {
    const configuredApiUrl = process.env.NEXT_PUBLIC_API_BASE_URL?.trim();
    if (!configuredApiUrl) {
      throw new Error('NEXT_PUBLIC_API_BASE_URL must be set for production builds.');
    }
    try {
      const apiUrl = new URL(configuredApiUrl);
      if (apiUrl.protocol !== 'https:' || apiUrl.username || apiUrl.password || apiUrl.pathname !== '/' || apiUrl.search || apiUrl.hash) throw new Error();
    } catch {
      throw new Error('NEXT_PUBLIC_API_BASE_URL must be an HTTPS API origin without credentials, path, query, or fragment for production builds.');
    }
  }

  return {
    reactStrictMode: true,
    poweredByHeader: false,
    async headers() {
      const headers = [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'Referrer-Policy', value: 'no-referrer' },
        { key: 'Permissions-Policy', value: 'camera=(self), geolocation=(self), microphone=()' },
        { key: 'Content-Security-Policy', value: "frame-ancestors 'none'" },
      ];
      if (phase !== PHASE_DEVELOPMENT_SERVER) {
        headers.push({ key: 'Strict-Transport-Security', value: 'max-age=31536000' });
      }
      return [{ source: '/:path*', headers }];
    },
    // Isolate both modes from stale, unreadable Next output on this OneDrive path.
    distDir: process.env.HRM_NEXT_DIST_DIR ?? (phase === PHASE_DEVELOPMENT_SERVER ? '.next-development' : '.next-production'),
    outputFileTracingRoot: path.join(__dirname, '../..'),
  };
};

export default nextConfig;
