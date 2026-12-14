import SectionFeed from '@/components/news/SectionFeed';
import { SECTIONS } from '@/lib/sections';

const section = SECTIONS.markets;

export const metadata = { title: section.title, description: section.description, alternates: { canonical: '/markets' } };

export default function Page({ searchParams }) {
  return <SectionFeed section={section} basePath="/markets" searchParams={searchParams} />;
}
