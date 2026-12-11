import SectionFeed from '@/components/news/SectionFeed';
import { SECTIONS } from '@/lib/sections';

const section = SECTIONS['technology'];

export const metadata = { title: section.title, description: section.description, alternates: { canonical: '/technology' } };

export default function Page({ searchParams }) {
  return <SectionFeed section={section} basePath="/technology" searchParams={searchParams} />;
}
