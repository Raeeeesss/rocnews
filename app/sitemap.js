import { getSql, isDatabaseConfigured } from '@/lib/db';
import { signInRequired, siteUrl } from '@/lib/env';

export const dynamic = 'force-dynamic';

const PUBLIC = ['', '/pricing', '/about', '/about/image-credits', '/methodology', '/sources', '/corrections', '/contact', '/privacy', '/terms', '/refunds'];
const STATIC = [...PUBLIC, '/latest', '/ai', '/developers', '/apps', '/devices', '/security', '/startups', '/tools', '/research', '/industry',
  '/markets', '/world', '/india', '/opportunities', '/brief', '/ask', '/topics'];

/**
 * Only indexable pages. When reading needs an account (the default), news
 * pages redirect visitors, so only the public pages and the programmes (which
 * have a public page each) are listed. With
 * OPEN_READING=true: synthesised stories (AI/editor), published opportunities
 * and topics as well.
 */
export default async function sitemap() {
  const base = siteUrl();
  const paywall = signInRequired();
  const entries = (paywall ? PUBLIC : STATIC).map((p) => ({ url: `${base}${p}`, changeFrequency: p === '' || p === '/latest' ? 'hourly' : 'daily' }));
  if (!isDatabaseConfigured()) return entries;
  const sql = getSql();
  if (paywall) {
    const programmes = await sql`select slug, updated_at from opportunities where editorial_status = 'published'`;
    return [...entries, { url: `${base}/opportunities`, changeFrequency: 'daily' }, ...programmes.map((o) => ({ url: `${base}/opportunities/${o.slug}`, lastModified: o.updated_at, changeFrequency: 'daily' }))];
  }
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
