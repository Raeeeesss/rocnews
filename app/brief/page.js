import Link from 'next/link';
import { briefArchive, latestBrief } from '@/lib/data/misc';
import { formatDate, formatDateTime, timeAgo } from '@/lib/format';
import { STATUS_META } from '@/lib/opportunities/status';
import { StatusPill, DeadlineText } from '@/components/opportunities/OpportunityCard';
import { EmptyState, PageHeader } from '@/components/ui/Primitives';

export const metadata = {
  title: 'Daily Intelligence Brief',
  description: 'The most important verified stories, opportunities, deadlines and tools of the day — in one page.',
  alternates: { canonical: '/brief' },
};

function Stories({ items }) {
  if (!items?.length) return <p className="text-[14px] text-muted">Nothing significant in this area since the last brief.</p>;
  return (
    <ol className="space-y-4">
      {items.map((s) => (
        <li key={s.id}>
          <Link href={`/story/${s.slug}`} className="text-[16px] font-bold leading-snug hover:text-green">{s.headline}</Link>
          {(s.why_it_matters || s.dek) && <p className="mt-1 text-[14px] leading-relaxed text-ink-2">{s.why_it_matters || s.dek}</p>}
          <div className="mt-1 text-[12px] text-muted">
            {s.publishers} · {timeAgo(s.first_published_at)}
            {s.verification_status === 'corroborated' || s.verification_status === 'primary_confirmed' ? ' · verified' : ' · single source'}
          </div>
        </li>
      ))}
    </ol>
  );
}

function Section({ n, title, children }) {
  return (
    <section className="border-t border-line py-7">
      <h2 className="mb-4 flex items-baseline gap-3 text-[20px] font-extrabold tracking-tight">
        <span className="text-[13px] font-bold text-green">{String(n).padStart(2, '0')}</span>
        {title}
      </h2>
      {children}
    </section>
  );
}

export default async function BriefPage({ searchParams }) {
  const sp = await searchParams;
  const date = typeof sp.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(sp.date) ? sp.date : null;
  const [brief, archive] = await Promise.all([latestBrief('global', date), briefArchive(14)]);
  if (!brief) {
    return (
      <>
        <PageHeader kicker="Daily" title="Intelligence Brief" />
        <div className="container-page py-6">
          <EmptyState title="No brief yet">The brief is assembled automatically several times a day once stories have been ingested.</EmptyState>
        </div>
      </>
    );
  }
  const s = brief.sections;
  return (
    <>
      <PageHeader kicker={`Daily Intelligence Brief · ${formatDate(brief.brief_date, { timeZone: 'UTC', extra: { weekday: 'long' } })}`} title="What matters today" description={`Assembled from verified RocNews data · last updated ${formatDateTime(brief.generated_at)}. Repeats from the previous brief are left out unless the story developed.`} />
      <div className="container-page grid gap-10 py-4 lg:grid-cols-[minmax(0,1fr)_260px]">
        <div className="min-w-0 max-w-3xl">
          <Section n={1} title="What matters most"><Stories items={s.whatMatters} /></Section>
          <Section n={2} title="Global developments"><Stories items={s.global} /></Section>
          <Section n={3} title="AI & technology"><Stories items={s.technology} /></Section>
          <Section n={4} title="Opportunities open now">
            {s.opportunities?.length ? (
              <ul className="space-y-3">
                {s.opportunities.map((o) => (
                  <li key={o.id}>
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusPill status={o.status} />
                      <Link href={`/opportunities/${o.slug}`} className="text-[15.5px] font-bold hover:text-green">{o.name}</Link>
                    </div>
                    <div className="mt-0.5 text-[13px] text-muted">{o.organisation}{o.benefit_value_text ? ` · ${o.benefit_value_text}` : ''}</div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[14px] text-muted">No open programmes in the brief today.</p>
            )}
          </Section>
          <Section n={5} title="New tools & models">
            {s.tools?.length ? (
              <ul className="space-y-3">
                {s.tools.map((d) => (
                  <li key={d.id}>
                    <a href={d.url} target="_blank" rel="noopener noreferrer nofollow" className="text-[15px] font-bold hover:text-green">{d.title}</a>
                    {d.description && <p className="line-clamp-2 text-[13.5px] text-muted">{d.description}</p>}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[14px] text-muted">No notable new tools since the last brief.</p>
            )}
          </Section>
          <Section n={6} title="Business & startups"><Stories items={s.business} /></Section>
          <Section n={7} title="Sports"><Stories items={s.sports} /></Section>
          <Section n={8} title="India & Kerala"><Stories items={s.india} /></Section>
          <Section n={9} title="Deadlines">
            {s.deadlines?.length ? (
              <ul className="space-y-2">
                {s.deadlines.map((d) => (
                  <li key={d.id} className="text-[14px]">
                    <Link href={`/opportunities/${d.slug}`} className="font-semibold hover:text-green">{d.name}</Link>
                    <div className="text-[12.5px]"><DeadlineText at={d.next_deadline_at} label={d.next_deadline_label} /></div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[14px] text-muted">No verified deadlines in the next 60 days.</p>
            )}
          </Section>
          <Section n={10} title="What to watch">
            <Stories items={s.watch?.stories} />
            {s.watch?.statusChanges?.length > 0 && (
              <div className="mt-5">
                <h3 className="kicker mb-2">Programme status changes</h3>
                <ul className="space-y-1 text-[13.5px]">
                  {s.watch.statusChanges.map((c, i) => (
                    <li key={i}>
                      <Link href={`/opportunities/${c.slug}`} className="font-semibold hover:text-green">{c.name}</Link>: {STATUS_META[c.from_status]?.label} → {STATUS_META[c.to_status]?.label}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {s.watch?.fixtures?.length > 0 && (
              <div className="mt-5">
                <h3 className="kicker mb-2">Fixtures in the next 48 hours</h3>
                <ul className="space-y-1 text-[13.5px]">
                  {s.watch.fixtures.map((f, i) => (
                    <li key={i}>{f.home_name} v {f.away_name} — {f.competition} · {formatDateTime(f.starts_at)}</li>
                  ))}
                </ul>
              </div>
            )}
          </Section>
        </div>
        <aside className="lg:pt-7">
          <h2 className="kicker mb-2">Previous briefs</h2>
          <ul className="space-y-1 text-[13.5px]">
            {archive.map((a) => {
              const d = new Date(a.brief_date).toISOString().slice(0, 10);
              return (
                <li key={d}>
                  <Link href={`/brief?date=${d}`} className="hover:text-green">{formatDate(a.brief_date, { timeZone: 'UTC' })}</Link> <span className="text-faint">· {a.stories} stories</span>
                </li>
              );
            })}
          </ul>
          <p className="mt-6 text-[12px] text-muted">Statuses in older briefs reflect that day; open a programme to see its live status.</p>
        </aside>
      </div>
    </>
  );
}
