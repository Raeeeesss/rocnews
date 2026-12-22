import SectionFeed from '@/components/news/SectionFeed';
import { SECTIONS } from '@/lib/sections';

// Back by the owner's call (22 Dec 2026): Latest, newest first, updating by itself.
const section = SECTIONS.latest;

export const metadata = { title: section.title, description: section.description, alternates: { canonical: '/latest' } };

export default function Page({ searchParams }) {
  return <SectionFeed section={section} basePath="/latest" searchParams={searchParams} />;
}
