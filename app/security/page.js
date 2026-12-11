import SectionFeed from '@/components/news/SectionFeed';
import { SECTIONS } from '@/lib/sections';

const section = SECTIONS.security;

export const metadata = { title: section.title, description: section.description, alternates: { canonical: '/security' } };

export default function Page({ searchParams }) {
  return <SectionFeed section={section} basePath="/security" searchParams={searchParams} />;
}
