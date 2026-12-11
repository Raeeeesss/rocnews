import SectionFeed from '@/components/news/SectionFeed';
import { SECTIONS } from '@/lib/sections';

const section = SECTIONS.devices;

export const metadata = { title: section.title, description: section.description, alternates: { canonical: '/devices' } };

export default function Page({ searchParams }) {
  return <SectionFeed section={section} basePath="/devices" searchParams={searchParams} />;
}
