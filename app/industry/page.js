import SectionFeed from '@/components/news/SectionFeed';
import { SECTIONS } from '@/lib/sections';

const section = SECTIONS.industry;

export const metadata = { title: section.title, description: section.description, alternates: { canonical: '/industry' } };

export default function Page({ searchParams }) {
  return <SectionFeed section={section} basePath="/industry" searchParams={searchParams} />;
}
