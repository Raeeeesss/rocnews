import Link from '@/components/ui/Link';
import { isVisitor, requireReader } from '@/lib/access';
import { paywallEnabled } from '@/lib/env';
import { ProgrammePreview } from '@/components/opportunities/ProgrammePreview';
import { notFound } from 'next/navigation';
import { getSession, isStaff } from '@/lib/auth';
import { getOpportunityBySlug, listOpportunities } from '@/lib/data/opportunities';
import { userItemState } from '@/lib/data/user';
import { INDIA_ELIGIBILITY_LABELS, STATUS_META, TYPE_LABELS, daysUntil } from '@/lib/opportunities/status';
import { formatDate, formatDateTime, hostname } from '@/lib/format';
import BookmarkButton from '@/components/actions/BookmarkButton';
import TrackSelect from '@/components/actions/TrackSelect';
import { StatusPill } from '@/components/opportunities/OpportunityCard';
import { Notice, SectionHeader } from '@/components/ui/Primitives';
import Icon from '@/components/ui/Icon';

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const o = await getOpportunityBySlug(slug);
  if (!o) return { title: 'Opportunity' };
  return {
    title: `${o.name}: ${o.benefit_value_text && o.benefit_value_text.length <= 50 ? o.benefit_value_text : TYPE_LABELS[o.type] || 'programme'}`,
    description: (o.summary || `${TYPE_LABELS[o.type]} by ${o.organisation}`).slice(0, 200),
    alternates: { canonical: `/opportunities/${o.slug}` },
  };
}

function Field({ label, children }) {
  if (!children) return null;
  return (
    <div className="grid gap-1 border-b border-line py-3 last:border-0 sm:grid-cols-[200px_1fr] sm:gap-4">
      <dt className="text-[13px] font-semibold text-muted">{label}</dt>
      <dd className="whitespace-pre-line text-[14.5px] leading-relaxed text-ink">{children}</dd>
    </div>
  );
}

export default async function OpportunityPage({ params }) {
  const { slug } = await params;
  if (isVisitor(await getSession())) {
    const [shown, open] = await Promise.all([getOpportunityBySlug(slug), listOpportunities({ status: 'open', sort: 'value', limit: 6 })]);
    if (!shown) notFound();
    return <ProgrammePreview o={shown} others={open.filter((x) => x.id !== shown.id).slice(0, 5)} paywall={paywallEnabled()} />;
  }
  const { user } = await requireReader(`/opportunities/${slug}`);
  const o = await getOpportunityBySlug(slug, { includeDraft: isStaff(user) });
  if (!o) notFound();
  const state = await userItemState(user?.id, { opportunityIds: [o.id] });
  const meta = STATUS_META[o.status] || STATUS_META.UNKNOWN;
  const closedLike = ['CLOSED', 'PAUSED', 'FULL'].includes(o.status);
  const derived = o.status !== o.manual_status;

  let statusExplain = meta.help;
  if (o.status === 'CLOSED' && o.manual_status !== 'CLOSED') statusExplain = 'All published deadlines have passed, so RocNews shows this as closed even though the organisation’s page may not say so yet.';
  else if (o.status === 'DEADLINE SOON') statusExplain = `The next deadline is in ${daysUntil(o.next_deadline_at)} day(s).`;
  else if (o.status === 'UPCOMING' && o.opens_at) statusExplain = `Applications are expected to open on ${formatDateTime(o.opens_at)}.`;

  return (
    <div className="container-page py-6">
      {o.editorial_status !== 'published' && (
        <div className="mb-4">
          <Notice tone="warn">Staff preview: this listing is a {o.editorial_status} and is not visible to readers.</Notice>
        </div>
      )}
      <nav className="mb-3 text-[12.5px] font-bold uppercase tracking-[0.06em] text-muted" aria-label="Breadcrumb">
        <Link href="/opportunities" className="text-green hover:underline">Opportunities</Link> <span className="text-line-2">|</span> {TYPE_LABELS[o.type] || o.type}
      </nav>
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2">
            <StatusPill status={o.status} large />
            {o.is_sponsored && (<><span className="text-line-2" aria-hidden>|</span><span className="text-[11.5px] font-bold uppercase tracking-[0.06em] text-amber">Sponsored listing</span></>)}
            {o.kerala_specific && (<><span className="text-line-2" aria-hidden>|</span><span className="text-[11.5px] font-bold uppercase tracking-[0.06em] text-green">Kerala</span></>)}
          </div>
          <h1 className="headline mt-3 text-[32px] leading-[1.1] sm:text-[42px]">{o.name}</h1>
          <p className="mt-1 text-[15px] font-semibold text-muted">{o.organisation}</p>
          {o.summary && <p className="mt-4 font-serif text-[19px] leading-[1.5] text-ink-2">{o.summary}</p>}

          <div className="mt-5">
            <Notice tone={closedLike ? 'warn' : o.status === 'UNKNOWN' ? 'info' : 'ok'}>
              <strong>{meta.label}.</strong> {statusExplain}
              {o.status_note ? ` ${o.status_note}` : ''}
              {derived && o.status !== 'DEADLINE SOON' ? ' (Computed from published dates.)' : ''}
            </Notice>
          </div>

          {o.verification_stale && (
            <div className="mt-3">
              <Notice tone="warn">
                {o.last_verified_at ? `Last verified ${formatDate(o.last_verified_at)} — more than 45 days ago.` : 'This listing has not been verified against the official page yet.'} Terms may have changed; confirm on the official page.
              </Notice>
            </div>
          )}

          <div className="mt-5 flex flex-wrap items-center gap-2">
            {!closedLike && o.application_url && (
              <a href={o.application_url} target="_blank" rel="noopener noreferrer" className="btn-primary">
                Apply on {hostname(o.application_url)} <Icon name="external" size={14} />
              </a>
            )}
            <a href={o.official_url} target="_blank" rel="noopener noreferrer" className={!closedLike && o.application_url ? 'btn-secondary' : 'btn-primary'}>
              Official page <Icon name="external" size={14} />
            </a>
            <BookmarkButton itemType="opportunity" itemId={o.id} initialSaved={state.bookmarks.has(`opportunity:${o.id}`)} />
            {isStaff(user) && (
              <Link href={`/admin/opportunities/${o.id}`} className="btn-ghost text-green">Edit</Link>
            )}
          </div>

          <section className="mt-8">
            <SectionHeader title="Benefits" />
            <dl className="card px-4">
              <Field label="Value">{o.benefit_value_text}</Field>
              <Field label="What you get">{o.benefits}</Field>
              <Field label="Duration">{o.duration_text}</Field>
            </dl>
          </section>

          <section className="mt-8">
            <SectionHeader title="Eligibility" />
            <dl className="card px-4">
              <Field label="India">{INDIA_ELIGIBILITY_LABELS[o.india_eligible]}</Field>
              <Field label="Geography">{o.geographic_eligibility}</Field>
              <Field label="Company age">{o.company_age_max_years ? `Up to ${o.company_age_max_years} years old` : null}</Field>
              <Field label="Funding">{o.funding_requirements}</Field>
              <Field label="Revenue">{o.revenue_requirements}</Field>
              <Field label="Team">{o.team_requirements}</Field>
              <Field label="Industry">{o.industry_restrictions}</Field>
            </dl>
          </section>

          <section className="mt-8">
            <SectionHeader title="How to apply" />
            <dl className="card px-4">
              <Field label="Process">{o.how_to_apply}</Field>
              <Field label="Documents">{o.required_documents}</Field>
              <Field label="Terms & restrictions">{o.terms_restrictions}</Field>
              {!o.how_to_apply && !o.required_documents && !o.terms_restrictions && <Field label="Process">See the official page for the current application process.</Field>}
            </dl>
          </section>

          {o.history.length > 0 && (
            <section className="mt-8">
              <SectionHeader title="Status timeline" description="Every status change we have recorded, with its source." />
              <ol className="relative ml-2 border-l-2 border-line pl-5">
                {o.history.map((h, i) => (
                  <li key={i} className="mb-4">
                    <span className="absolute -left-[6px] mt-1.5 h-2.5 w-2.5 bg-ink" aria-hidden />
                    <div className="flex flex-wrap items-center gap-2 text-[13px]">
                      {h.from_status && (<><StatusPill status={h.from_status} /> →</>)}
                      <StatusPill status={h.to_status} />
                      <span className="text-muted">{formatDateTime(h.changed_at)}</span>
                    </div>
                    {h.reason && <p className="mt-1 text-[13.5px] text-ink-2">{h.reason}</p>}
                    {h.source_url && (
                      <a href={h.source_url} target="_blank" rel="noopener noreferrer nofollow" className="text-[12px] font-semibold text-green hover:underline">
                        Source: {hostname(h.source_url)}
                      </a>
                    )}
                  </li>
                ))}
              </ol>
            </section>
          )}

          {o.news.length > 0 && (
            <section className="mt-8">
              <SectionHeader title={`Recent news about ${o.organisation}`} />
              <ul className="space-y-2">
                {o.news.map((n) => (
                  <li key={n.slug}>
                    <Link href={`/story/${n.slug}`} className="text-[14.5px] font-semibold hover:text-green">{n.headline}</Link>
                    <span className="ml-2 text-[12px] text-muted">{formatDate(n.first_published_at)}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <aside className="space-y-6">
          <section className="card space-y-3 p-4">
            <h2 className="text-[14.5px] font-bold">Deadlines</h2>
            {o.deadlines.length ? (
              <ul className="space-y-2">
                {o.deadlines.map((d) => {
                  const past = new Date(d.due_at) < new Date();
                  return (
                    <li key={`${d.label}-${d.due_at}`} className={`text-[13.5px] ${past ? 'text-faint line-through' : ''}`}>
                      <div className="font-semibold">{d.label}</div>
                      <div>{formatDateTime(d.due_at, d.timezone || 'Asia/Kolkata')}</div>
                      {d.timezone && d.timezone !== 'Asia/Kolkata' && <div className="text-[12px] text-muted">{formatDateTime(d.due_at)} (IST)</div>}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-[13.5px] text-muted">{o.is_rolling ? 'Rolling applications — no fixed deadline.' : 'No deadline has been published.'}</p>
            )}
            <div className="border-t border-line pt-3">
              <TrackSelect opportunityId={o.id} initialStage={state.tracking.get(o.id) || null} />
            </div>
          </section>

          <section className="card space-y-2 p-4 text-[13px]">
            <h2 className="text-[14.5px] font-bold">Verification</h2>
            <p><span className="text-muted">Last verified:</span> {o.last_verified_at ? formatDate(o.last_verified_at) : 'not yet'}</p>
            <p><span className="text-muted">Confidence:</span> <span className="capitalize">{o.confidence}</span></p>
            {o.page_checked_at && <p><span className="text-muted">Official page last checked:</span> {formatDate(o.page_checked_at)}</p>}
            {o.verification_notes && <p className="text-muted">{o.verification_notes}</p>}
            <Link href={`/contact?kind=opportunity_update&item=opportunity:${o.id}&page=${encodeURIComponent(`/opportunities/${o.slug}`)}`} className="inline-block font-semibold text-green hover:underline">
              Report outdated information →
            </Link>
          </section>

          {o.versions.length > 0 && (
            <section className="text-[12.5px] text-muted">
              <h2 className="mb-1 font-bold text-ink-2">Listing changes</h2>
              <ul className="space-y-1">
                {o.versions.map((v) => (
                  <li key={v.version}>v{v.version} · {formatDate(v.created_at)}{v.change_summary ? ` — ${v.change_summary}` : ''}</li>
                ))}
              </ul>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
