import { execSync } from 'node:child_process';

/** @type {import('next').NextConfig} */

const isProd = process.env.NODE_ENV === 'production';

// One id per release (the git commit). The Home Screen app compares it with
// /api/version and offers "Update" when a newer RocNews is live.
const appVersion = (() => {
  const sha = process.env.VERCEL_GIT_COMMIT_SHA;
  if (sha) return sha.slice(0, 12);
  try {
    return execSync('git rev-parse --short=12 HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  } catch {
    return '';
  }
})();

const supabaseOrigin = (() => {
  try {
    return process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).origin : '';
  } catch {
    return '';
  }
})();

// Content Security Policy. Next.js injects inline bootstrap scripts, so
// 'unsafe-inline' is required for scripts unless nonce-based CSP is adopted
// (tracked in docs/operations/SECURITY.md). Everything else is locked down.
const csp = [
  "default-src 'self'",
  // Cashfree's checkout script, loaded on the payment step for readers in India (UPI).
  `script-src 'self' 'unsafe-inline' https://sdk.cashfree.com${isProd ? '' : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  `connect-src 'self'${supabaseOrigin ? ' ' + supabaseOrigin : ''} https://*.cashfree.com`,
  // Videos from official YouTube channels play in YouTube's privacy-enhanced player.
  'frame-src https://www.youtube-nocookie.com https://*.cashfree.com',
  "frame-ancestors 'none'",
  "base-uri 'self'",
  // Server actions redirect to Dodo Payments' hosted checkout and customer portal;
  // Cashfree's checkout may post to its own pages.
  "form-action 'self' https://*.dodopayments.com https://*.cashfree.com",
  "object-src 'none'",
  ...(isProd ? ['upgrade-insecure-requests'] : []),
].join('; ');

const securityHeaders = [
  { key: 'Content-Security-Policy', value: csp },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), interest-cohort=()' },
  ...(isProd ? [{ key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' }] : []),
];

const nextConfig = {
  env: { NEXT_PUBLIC_APP_VERSION: appVersion },
  poweredByHeader: false,
  reactStrictMode: true,
  serverExternalPackages: ['postgres'],
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      // The service worker must always be revalidated so updates reach installed apps.
      { source: '/sw.js', headers: [{ key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' }, { key: 'Content-Type', value: 'application/javascript; charset=utf-8' }] },
    ];
  },
  // Sections removed in the IT-only relaunch (Dec 2026): keep old links working.
  async redirects() {
    return [
      { source: '/technology', destination: '/industry', permanent: true },
      { source: '/business', destination: '/industry', permanent: true },
      { source: '/kerala', destination: '/india', permanent: true },
      { source: '/sports', destination: '/', permanent: true },
      { source: '/sports/:path*', destination: '/', permanent: true },
    ];
  },
};

export default nextConfig;
