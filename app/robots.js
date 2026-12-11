import { siteUrl } from '@/lib/env';

export default function robots() {
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/admin', '/api/', '/account', '/bookmarks', '/collections', '/notifications', '/preferences', '/onboarding', '/following', '/for-you', '/opportunities/tracker', '/search', '/auth/', '/device', '/offline'] }],
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
