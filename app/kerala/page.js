import Link from 'next/link';
import SectionFeed from '@/components/news/SectionFeed';
import { OpportunitiesAside } from '@/components/news/Asides';
import { SectionHeader } from '@/components/ui/Primitives';
import { SECTIONS } from '@/lib/sections';

const section = SECTIONS.kerala;

export const metadata = { title: section.title, description: section.description, alternates: { canonical: '/kerala' } };

const TOPICS = [
  ['ksum', 'Kerala Startup Mission'],
  ['technopark', 'Technopark'],
  ['kerala-government', 'Kerala Government'],
  ['kerala-blasters', 'Kerala Blasters'],
  ['kerala-cricket', 'Kerala cricket'],
];

export default function Page({ searchParams }) {
  return (
    <SectionFeed
      section={section}
      basePath="/kerala"
      searchParams={searchParams}
      aside={
        <>
          <OpportunitiesAside title="Kerala programmes" kerala />
          <section>
            <SectionHeader title="Follow Kerala topics" />
            <div className="flex flex-wrap gap-2">
              {TOPICS.map(([slug, name]) => (
                <Link key={slug} href={`/topics/${slug}`} className="rounded-full border border-line bg-card px-3 py-1 text-[13px] font-semibold text-ink-2 hover:text-green">
                  {name}
                </Link>
              ))}
            </div>
          </section>
        </>
      }
    />
  );
}
