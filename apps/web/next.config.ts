import type { NextConfig } from 'next';
import { PHASE_DEVELOPMENT_SERVER } from 'next/constants';
import path from 'node:path';

const nextConfig = (phase: string): NextConfig => ({
  reactStrictMode: true,
  poweredByHeader: false,
  // Isolate both modes from stale, unreadable Next output on this OneDrive path.
  distDir: process.env.HRM_NEXT_DIST_DIR ?? (phase === PHASE_DEVELOPMENT_SERVER ? '.next-development' : '.next-production'),
  outputFileTracingRoot: path.join(__dirname, '../..'),
});

export default nextConfig;
