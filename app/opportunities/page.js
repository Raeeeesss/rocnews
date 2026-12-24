import Link from '@/components/ui/Link';
import { isVisitor, requireReader } from '@/lib/access';
import { getSession } from '@/lib/auth';
import { paywallEnabled } from '@/lib/env';
import { ProgrammesPreview } from '@/components/opportunities/ProgrammePreview';
import { listOpportunities, opportunityStatusCounts, recentStatusChanges } from '@/lib/data/opportunities';
import { userItemState } from '@/lib/data/user';
import { STATUS_META, TYPE_LABELS } from '@/lib/opportunities/status';
import { formatDate } from '@/lib/format';
import OpportunityCard, { StatusPill } from '@/components/opportunities/OpportunityCard';
import { EmptyState, PageHeader, SectionHeader } from '@/components/ui/Primitives';

export const metadata = {
  title: 'Startup credits and programmes open now',
  description: 'Free cloud and AI credits, grants, accelerators and government schemes for startups: what each is worth, its deadline, and whether it is open to founders in India.',
  alternates: { canonical: '/opportunities' },
};

const STATUS_FILTERS = [
  ['', 'All'],
  ['open', 'Open now'],
  ['DEADLINE SOON', 'Deadline soon'],
  ['UPCOMING', 'Upcoming'],
  ['LIMITED', 'Limited'],
  ['PAUSED', 'Paused'],
  ['FULL', 'Full'],
  ['CLOSED', 'Closed'],
  ['UNKNOWN', 'Unknown'],
];
const SORTS = [
  ['relevance', 'Status'],
  ['deadline', 'Deadline'],
  ['value', 'Value'],
  ['verified', 'Recently verified'],
];

export default async function OpportunitiesPage({ searchParams }) {
  if (isVisitor(await getSession())) return <ProgrammesPreview items={await listOpportunities({ limit: 100 })} paywall={paywallEnabled()} />;
  const sp = await searchParams;
  const status = STATUS_FILTERS.some(([v]) => v === sp.status) ? sp.status || null : null;
  const type = TYPE_LABELS[sp.type] ? sp.type : null;
  const india = sp.india === '1';
  const kerala = sp.kerala === '1';
  const sort = SORTS.some(([v]) => v === sp.sort) ? sp.sort : 'relevance';
  const q = typeof sp.q === 'string' && sp.q.trim() ? sp.q.trim().slice(0, 100) : null;
  const [items, counts, changes] = await Promise.all([
    listOpportunities({ status, type, india, kerala, q, sort, limit: 100 }),
    opportunityStatusCounts(),
    recentStatusChanges({ days: 60, limit: 6 }),
  ]);
  const { user } = await requireReader('/opportunities');
  const state = await userItemState(user?.id, { opportunityIds: items.map((o) => o.id) });
  const countOf = (s) => (s === 'open' ? counts.filter((c) => ['OPEN', 'DEADLINE SOON', 'LIMITED'].includes(c.status)).reduce((a, c) => a + c.n, 0) : s ? counts.find((c) => c.status === s)?.n || 0 : counts.reduce((a, c) => a + c.n, 0));
  const qs = (patch) => {
    const p = new URLSearchParams();
    const merged = { status: status || '', type: type || '', india: india ? '1' : '', kerala: kerala ? '1' : '', sort: sort === 'relevance' ? '' : sort, q: q || '', ...patch };
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, v);
    const s = p.toString();
    return s ? `/opportunities?${s}` : '/opportunities';
  };

  return (
    <>
      <PageHeader
        kicker="Act on it"
        title="Opportunities"
        description="Startup programmes, grants, credits and schemes. Status is computed from official deadlines every time you load the page — a programme that has closed is never shown as open."
      >
        {user ? (
          <Link href="/opportunities/tracker" className="btn-secondary">
            My tracker
          </Link>
        ) : null}
      </PageHeader>
      <div className="container-page py-6">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="min-w-0">
            <form action="/opportunities" className="mb-4 flex flex-wrap gap-2" role="search">
              <input type="search" name="q" defaultValue={q || ''} placeholder="Search programmes, organisations…" className="min-w-0 flex-1" aria-label="Search opportunities" />
              {status && <input type="hidden" name="status" value={status} />}
              {type && <input type="hidden" name="type" value={type} />}
              {india && <input type="hidden" name="india" value="1" />}
              <button className="btn-primary">Search</button>
            </form>

            <nav className="scrollbar-none mb-3 flex gap-5 overflow-x-auto border-b border-line" aria-label="Status">
              {STATUS_FILTERS.map(([v, label]) => (
                <Link key={label} href={qs({ status: v })} aria-current={(status || '') === v ? 'true' : undefined} className="chip -mb-px">
                  {label} <span className="font-normal text-faint">{countOf(v)}</span>
                </Link>
              ))}
            </nav>

            <div className="mb-5 flex flex-wrap items-center gap-2 text-[13px]">
              <Link href={qs({ india: india ? '' : '1' })} aria-pressed={india ? 'true' : 'false'} className="chip">
                <span aria-hidden>{india ? '☑' : '☐'}</span> Open to Indian founders
              </Link>
              <Link href={qs({ kerala: kerala ? '' : '1' })} aria-pressed={kerala ? 'true' : 'false'} className="chip">
                <span aria-hidden>{kerala ? '☑' : '☐'}</span> Kerala-specific
              </Link>
              {/* On phones the two lists share one row and fit the screen. */}
              <form action="/opportunities" className="grid w-full grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-center gap-2 sm:flex sm:w-auto">
                {status && <input type="hidden" name="status" value={status} />}
                {india && <input type="hidden" name="india" value="1" />}
                {kerala && <input type="hidden" name="kerala" value="1" />}
                {q && <input type="hidden" name="q" value={q} />}
                <label htmlFor="type" className="sr-only">Type</label>
                <select id="type" name="type" defaultValue={type || ''} className="w-full min-w-0 !py-1 sm:w-auto sm:text-[13px]">
                  <option value="">All types</option>
                  {Object.entries(TYPE_LABELS).map(([k, l]) => (
                    <option key={k} value={k}>{l}</option>
                  ))}
                </select>
                <label htmlFor="sort" className="sr-only">Sort</label>
                <select id="sort" name="sort" defaultValue={sort} className="w-full min-w-0 !py-1 sm:w-auto sm:text-[13px]">
                  {SORTS.map(([k, l]) => (
                    <option key={k} value={k}>Sort: {l}</option>
                  ))}
                </select>
                <button className="btn-secondary !py-1">Apply</button>
              </form>
            </div>

            {items.length ? (
              <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
                {items.map((o) => (
                  <OpportunityCard key={o.id} o={o} saved={state.bookmarks.has(`opportunity:${o.id}`)} />
                ))}
              </div>
            ) : (
              <EmptyState title="No programmes match these filters" action={<Link href="/opportunities" className="btn-secondary">Clear filters</Link>}>
                Try removing a filter. Know a programme we are missing? <Link href="/contact?kind=opportunity_update" className="link">Tell us</Link>.
              </EmptyState>
            )}
          </div>

          <aside className="space-y-8">
            <section>
              <SectionHeader title="Recent status changes" />
              {changes.length ? (
                <ul className="space-y-3">
                  {changes.map((c) => (
                    <li key={`${c.slug}-${c.changed_at}`} className="text-[13.5px]">
                      <Link href={`/opportunities/${c.slug}`} className="font-semibold hover:text-green">{c.name}</Link>
                      <div className="mt-1 flex items-center gap-1.5 text-[12px] text-muted">
                        <StatusPill status={c.from_status} /> → <StatusPill status={c.to_status} />
                        <span>{formatDate(c.changed_at)}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-[13px] text-muted">No status changes recorded recently.</p>
              )}
            </section>
            <section className="card p-4">
              <h2 className="text-[14.5px] font-bold">What the statuses mean</h2>
              <dl className="mt-2 space-y-2 text-[12.5px]">
                {Object.entries(STATUS_META).map(([k, m]) => (
                  <div key={k}>
                    <dt><StatusPill status={k} /></dt>
                    <dd className="mt-0.5 text-muted">{m.help}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-3 text-[12px] text-muted">Every listing links to its official page. Always confirm terms there before applying.</p>
            </section>
          </aside>
        </div>
      </div>
    </>
  );
}
