import SectionFeed from '@/components/news/SectionFeed';
import { SECTIONS } from '@/lib/sections';

const section = SECTIONS['business'];

export const metadata = { title: section.title, description: section.description, alternates: { canonical: '/business' } };

export default function Page({ searchParams }) {
  return <SectionFeed section={section} basePath="/business" searchParams={searchParams} />;
}
