import Link from '@/components/ui/Link';
import { PageHeader } from '@/components/ui/Primitives';
import { formatDate, formatDateTime } from '@/lib/format';
import { TRIAL_DAYS } from '@/lib/billing/trial';
import { INDIA_ELIGIBILITY_LABELS, STATUS_META, TYPE_LABELS } from '@/lib/opportunities/status';
import { DeadlineText, StatusPill } from './OpportunityCard';

/**
 * What visitors (and search engines, which see exactly the same) get of the
 * programmes: what each one is, what it is worth and whether it is still open.
 * Requirements, steps, documents, links and reminders need an account.
 */

function Join({ paywall, children }) {
  return (
    <section className="mt-8 border-y-[3px] border-ink py-5">
      <h2 className="font-display text-[24px] font-black leading-tight">{children}</h2>
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        <Link href="/signup" className="btn h-12 bg-red !px-6 text-[15px] font-bold text-white hover:bg-[#9e1016]">
          {paywall && TRIAL_DAYS ? `Try ${TRIAL_DAYS} days free` : 'Create account'}
        </Link>
        <Link href="/signin" className="link text-[14.5px] font-semibold">
          Sign in
        </Link>
        {paywall && TRIAL_DAYS > 0 && <span className="text-[14px] text-muted">No card needed</span>}
      </div>
    </section>
  );
}

function Fact({ label, children }) {
  if (!children) return null;
  return (
    <div className="grid gap-1 border-b border-line py-3 last:border-0 sm:grid-cols-[200px_1fr] sm:gap-4">
      <dt className="text-[13px] font-semibold text-muted">{label}</dt>
      <dd className="text-[15px] leading-relaxed text-ink">{children}</dd>
    </div>
  );
}

export function ProgrammePreview({ o, others = [], paywall }) {
  const next = o.deadlines.find((d) => new Date(d.due_at) > new Date());
  return (
    <div className="container-page py-6">
      <nav className="mb-3 text-[12.5px] font-bold uppercase tracking-[0.06em] text-muted" aria-label="Breadcrumb">
        <Link href="/opportunities" className="text-green hover:underline">Programmes</Link> <span className="text-line-2">|</span> {TYPE_LABELS[o.type] || o.type}
      </nav>
      <div className="max-w-[760px]">
        <StatusPill status={o.status} large />
        <h1 className="headline mt-3 text-[32px] leading-[1.1] sm:text-[42px]">{o.name}</h1>
        <p className="mt-1 text-[15px] font-semibold text-muted">{o.organisation}</p>
        {o.summary && <p className="mt-4 font-serif text-[19px] leading-[1.5] text-ink-2">{o.summary}</p>}
        <dl className="mt-6 border-t border-line">
          <Fact label="Status">{STATUS_META[o.status]?.help}</Fact>
          <Fact label="Value">{o.benefit_value_text}</Fact>
          <Fact label="Duration">{o.duration_text}</Fact>
          <Fact label="Next deadline">{next ? formatDateTime(next.due_at, next.timezone || 'Asia/Kolkata') : o.is_rolling ? 'None: applications are rolling' : null}</Fact>
          <Fact label="Founders in India">{INDIA_ELIGIBILITY_LABELS[o.india_eligible]}</Fact>
          <Fact label="Last checked by RocNews">{o.last_verified_at ? formatDate(o.last_verified_at) : null}</Fact>
        </dl>
        <Join paywall={paywall}>See who qualifies and how to apply, and get reminded before it closes.</Join>
        {others.length > 0 && (
          <section className="mt-8">
            <h2 className="mb-2 text-[15px] font-bold">Other programmes open now</h2>
            <ProgrammeList items={others} />
          </section>
        )}
      </div>
    </div>
  );
}

function ProgrammeList({ items }) {
  return (
    <ul>
      {items.map((o) => (
        <li key={o.id} className="border-b border-line py-4 last:border-0">
          <StatusPill status={o.status} />
          <Link href={`/opportunities/${o.slug}`} className="headline mt-1 block text-[20px] leading-snug hover:underline">
            {o.name}
          </Link>
          {o.benefit_value_text && <p className="mt-0.5 text-[15px] font-semibold text-ink-2">{o.benefit_value_text}</p>}
          <p className="mt-0.5 text-[13.5px] text-muted">
            {o.organisation}
            {o.next_deadline_at && (
              <>
                {' · '}
                <DeadlineText at={o.next_deadline_at} label={o.next_deadline_label} compact />
              </>
            )}
          </p>
        </li>
      ))}
    </ul>
  );
}

export function ProgrammesPreview({ items, paywall }) {
  const open = items.filter((o) => ['OPEN', 'DEADLINE SOON', 'LIMITED'].includes(o.status));
  const rest = items.filter((o) => !open.includes(o));
  return (
    <>
      <PageHeader kicker="Act now" title="Startup credits and programmes" description="Cloud and AI credits, grants, accelerators and government schemes, with what they are worth and whether they are still open. Status is worked out from the official deadlines." />
      <div className="container-page max-w-[860px] py-6">
        <h2 className="text-[15px] font-bold text-green">Open now</h2>
        <ProgrammeList items={open} />
        <Join paywall={paywall}>See who qualifies and how to apply, and get reminded before each one closes.</Join>
        {rest.length > 0 && (
          <section className="mt-8">
            <h2 className="text-[15px] font-bold">Closed, paused or not open yet</h2>
            <ProgrammeList items={rest} />
          </section>
        )}
      </div>
    </>
  );
}
