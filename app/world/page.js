import SectionFeed from '@/components/news/SectionFeed';
import { SECTIONS } from '@/lib/sections';

const section = SECTIONS['world'];

export const metadata = { title: section.title, description: section.description, alternates: { canonical: '/world' } };

export default function Page({ searchParams }) {
  return <SectionFeed section={section} basePath="/world" searchParams={searchParams} />;
}
