import Link from '@/components/ui/Link';
import { requireReader } from '@/lib/access';
import { listEntities } from '@/lib/data/misc';
import { PageHeader, SectionHeader } from '@/components/ui/Primitives';

export const metadata = {
  title: 'Topics & companies',
  description: 'Follow companies, organisations, teams and topics to get the stories that matter about them.',
  alternates: { canonical: '/topics' },
};

const GROUPS = [
  ['company', 'Companies'],
  ['organisation', 'Organisations & institutions'],
  ['topic', 'Topics'],
  ['team', 'Teams'],
  ['competition', 'Competitions & leagues'],
];

export default async function TopicsPage({ searchParams }) {
  const sp = await searchParams;
  await requireReader('/topics');
  const only = GROUPS.some(([k]) => k === sp.kind) ? sp.kind : null;
  const entities = await listEntities({ kinds: only ? [only] : null });
  return (
    <>
      <PageHeader kicker="Follow" title={only === 'company' ? 'Companies' : 'Topics & companies'} description="Open any page to see its latest verified stories and follow it for alerts.">
        <nav className="flex flex-wrap gap-x-5" aria-label="Kind">
          <Link href="/topics" aria-current={!only ? 'page' : undefined} className="chip">All</Link>
          {GROUPS.map(([k, l]) => (
            <Link key={k} href={`/topics?kind=${k}`} aria-current={only === k ? 'page' : undefined} className="chip">{l}</Link>
          ))}
        </nav>
      </PageHeader>
      <div className="container-page space-y-8 py-6">
        {GROUPS.filter(([k]) => !only || k === only).map(([kind, label]) => {
          const list = entities.filter((e) => e.kind === kind);
          if (!list.length) return null;
          return (
            <section key={kind}>
              <SectionHeader title={label} />
              <ul className="grid gap-x-8 sm:grid-cols-2 lg:grid-cols-4">
                {list.map((e) => (
                  <li key={e.id}>
                    <Link href={`/topics/${e.slug}`} className="group flex items-baseline justify-between gap-2 border-b border-line py-2.5">
                      <span className="truncate font-serif text-[16.5px] font-semibold group-hover:underline">{e.name}</span>
                      {e.recent > 0 && <span className="shrink-0 text-[12px] text-faint">{e.recent} new</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </>
  );
}
