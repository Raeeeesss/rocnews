import SectionFeed from '@/components/news/SectionFeed';
import Fixtures, { SportsNav } from '@/components/sports/Fixtures';
import { SECTIONS } from '@/lib/sections';

const section = SECTIONS.sports;

export const metadata = { title: section.title, description: section.description, alternates: { canonical: '/sports' } };

export default function Page({ searchParams }) {
  return <SectionFeed section={section} basePath="/sports" searchParams={searchParams} before={<SportsNav active="/sports" />} aside={<Fixtures />} />;
}
