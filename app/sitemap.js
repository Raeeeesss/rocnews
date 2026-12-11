import { getSql, isDatabaseConfigured } from '@/lib/db';
import { siteUrl } from '@/lib/env';

export const dynamic = 'force-dynamic';

const STATIC = ['', '/latest', '/world', '/india', '/kerala', '/technology', '/ai', '/startups', '/business', '/research', '/tools', '/sports',
  '/sports/football', '/sports/cricket', '/sports/motorsport', '/sports/tennis', '/sports/more', '/opportunities', '/brief', '/ask', '/topics',
  '/about', '/methodology', '/sources', '/corrections', '/contact', '/privacy', '/terms'];

/** Only indexable pages: synthesised stories (AI/editor), published opportunities, topics. */
export default async function sitemap() {
  const base = siteUrl();
  const entries = STATIC.map((p) => ({ url: `${base}${p}`, changeFrequency: p === '' || p === '/latest' ? 'hourly' : 'daily' }));
  if (!isDatabaseConfigured()) return entries;
  const sql = getSql();
  const [stories, opps, topics] = await Promise.all([
    sql`select slug, updated_at from stories where status = 'published' and summary_method in ('ai', 'editor') and first_published_at > now() - interval '30 days' order by first_published_at desc limit 5000`,
    sql`select slug, updated_at from opportunities where editorial_status = 'published'`,
    sql`select slug from entities`,
  ]);
  return [
    ...entries,
    ...stories.map((s) => ({ url: `${base}/story/${s.slug}`, lastModified: s.updated_at })),
    ...opps.map((o) => ({ url: `${base}/opportunities/${o.slug}`, lastModified: o.updated_at, changeFrequency: 'daily' })),
    ...topics.map((t) => ({ url: `${base}/topics/${t.slug}`, changeFrequency: 'daily' })),
  ];
}
