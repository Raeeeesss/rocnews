import SectionFeed from '@/components/news/SectionFeed';
import { SECTIONS } from '@/lib/sections';

const section = SECTIONS.developers;

export const metadata = { title: section.title, description: section.description, alternates: { canonical: '/developers' } };

export default function Page({ searchParams }) {
  return <SectionFeed section={section} basePath="/developers" searchParams={searchParams} />;
}
