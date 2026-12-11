import { notFound } from 'next/navigation';
import SectionFeed from '@/components/news/SectionFeed';
import Fixtures, { SportsNav } from '@/components/sports/Fixtures';
import { SPORT_PAGES } from '@/lib/sections';

export function generateStaticParams() {
  return Object.keys(SPORT_PAGES).map((sport) => ({ sport }));
}
export const dynamicParams = false;

export async function generateMetadata({ params }) {
  const { sport } = await params;
  const p = SPORT_PAGES[sport];
  return p ? { title: p.title, description: `${p.title} news from verified publishers, with fixtures and results from licensed data providers.`, alternates: { canonical: `/sports/${sport}` } } : {};
}

export default async function Page({ params, searchParams }) {
  const { sport } = await params;
  const p = SPORT_PAGES[sport];
  if (!p) notFound();
  const section = { title: p.title, kicker: 'Sports', categories: p.categories, description: `${p.title} news from verified publishers.` };
  return (
    <SectionFeed
      section={section}
      basePath={`/sports/${sport}`}
      searchParams={searchParams}
      before={<SportsNav active={`/sports/${sport}`} />}
      aside={['football', 'cricket'].includes(p.sport) ? <Fixtures sport={p.sport} /> : null}
    />
  );
}
