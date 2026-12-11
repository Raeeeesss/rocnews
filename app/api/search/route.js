import { NextResponse } from 'next/server';
import { readerAccessForApi } from '@/lib/access';
import { search } from '@/lib/data/misc';
import { clientIp, rateLimit } from '@/lib/security/rate-limit';

/** JSON search API (stories, opportunities, discoveries, entities). */
export async function GET(request) {
  const q = new URL(request.url).searchParams.get('q')?.trim().slice(0, 200) || '';
  const reader = await readerAccessForApi();
  if (!reader.ok) return NextResponse.json({ error: reader.error }, { status: reader.status });
  if (q.length < 2) return NextResponse.json({ error: 'Query must be at least 2 characters.' }, { status: 400 });
  if (!(await rateLimit(`search:${await clientIp()}`, { windowSeconds: 60, max: 60 }))) return NextResponse.json({ error: 'Too many requests.' }, { status: 429 });
  const r = await search(q, { limit: 20 });
  return NextResponse.json({
    query: q,
    stories: r.stories.map((s) => ({ slug: s.slug, url: `/story/${s.slug}`, headline: s.headline, category: s.category, published_at: s.first_published_at, verification: s.verification_status })),
    opportunities: r.opportunities.map((o) => ({ slug: o.slug, url: `/opportunities/${o.slug}`, name: o.name, organisation: o.organisation, status: o.status, next_deadline_at: o.next_deadline_at })),
    discoveries: r.discoveries.map((d) => ({ kind: d.kind, title: d.title, url: d.url, license: d.license })),
    entities: r.entities.map((e) => ({ slug: e.slug, name: e.name, kind: e.kind, url: `/topics/${e.slug}` })),
  });
}
