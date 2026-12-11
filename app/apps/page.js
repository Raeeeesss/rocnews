import SectionFeed from '@/components/news/SectionFeed';
import { SECTIONS } from '@/lib/sections';

const section = SECTIONS.apps;

export const metadata = { title: section.title, description: section.description, alternates: { canonical: '/apps' } };

export default function Page({ searchParams }) {
  return <SectionFeed section={section} basePath="/apps" searchParams={searchParams} />;
}
