import SectionFeed from '@/components/news/SectionFeed';
import { SECTIONS } from '@/lib/sections';

const section = SECTIONS['latest'];

export const metadata = { title: section.title, description: section.description, alternates: { canonical: '/latest' } };

export default function Page({ searchParams }) {
  return <SectionFeed section={section} basePath="/latest" searchParams={searchParams} />;
}
