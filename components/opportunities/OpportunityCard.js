import Link from '@/components/ui/Link';
import { STATUS_META, TYPE_LABELS, daysUntil } from '@/lib/opportunities/status';
import { formatDate, formatDateTime } from '@/lib/format';
import BookmarkButton from '@/components/actions/BookmarkButton';
import Icon from '@/components/ui/Icon';

const TONES = {
  open: 'text-green',
  urgent: 'text-red',
  warn: 'text-amber',
  info: 'text-blue',
  muted: 'text-ink-2',
  closed: 'text-muted line-through decoration-1',
  unknown: 'text-muted',
};

export function StatusPill({ status, large = false }) {
  const m = STATUS_META[status] || STATUS_META.UNKNOWN;
  return (
    <span title={m.help} className={`inline-flex items-center font-bold uppercase tracking-[0.06em] ${large ? 'text-[13px]' : 'text-[11.5px]'} ${TONES[m.tone]}`}>
      {m.label}
    </span>
  );
}

export function DeadlineText({ at, label, compact = false }) {
  if (!at) return null;
  const d = daysUntil(at);
  const when = d <= 0 ? 'today' : d === 1 ? 'tomorrow' : `in ${d} days`;
  return (
    <span className={`inline-flex items-center gap-1 ${d <= 7 ? 'font-semibold text-red' : 'text-ink-2'}`}>
      <Icon name="clock" size={13} />
      {compact ? `${label && label !== 'Application deadline' ? `${label}: ` : 'Deadline '}${when}` : `${label || 'Deadline'}: ${formatDateTime(at)} (${when})`}
    </span>
  );
}

export default function OpportunityCard({ o, saved = false }) {
  return (
    <article className="flex h-full flex-col border-t-[3px] border-ink pt-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <StatusPill status={o.status} />
          <span className="text-line-2" aria-hidden>|</span>
          <span className="text-[11.5px] font-bold uppercase tracking-[0.06em] text-muted">{TYPE_LABELS[o.type] || o.type}</span>
          {o.is_sponsored && <span className="text-[11.5px] font-bold uppercase tracking-[0.06em] text-amber">Sponsored</span>}
        </div>
        <BookmarkButton itemType="opportunity" itemId={o.id} initialSaved={saved} compact />
      </div>
      <h3 className="headline mt-1.5 text-[19px] leading-snug">
        <Link href={`/opportunities/${o.slug}`} className="hover:underline">
          {o.name}
        </Link>
      </h3>
      <div className="text-[13px] font-medium text-muted">{o.organisation}</div>
      {o.benefit_value_text && <p className="mt-2 text-[14px] font-semibold text-ink">{o.benefit_value_text}</p>}
      {o.summary && <p className="mt-1 line-clamp-2 text-[13.5px] leading-relaxed text-muted">{o.summary}</p>}
      <div className="mt-auto space-y-1 pt-3 text-[12.5px]">
        {o.next_deadline_at ? <DeadlineText at={o.next_deadline_at} label={o.next_deadline_label} compact /> : o.is_rolling ? <span className="text-ink-2">Rolling applications</span> : null}
        <div className="flex flex-wrap items-center gap-x-2 text-muted">
          <span>{o.india_eligible === 'yes' ? 'India: eligible' : o.india_eligible === 'partial' ? 'India: conditional' : o.india_eligible === 'no' ? 'India: not eligible' : 'India: not stated'}</span>
          <span aria-hidden>·</span>
          <span className={o.verification_stale ? 'text-amber' : ''}>{o.last_verified_at ? `Verified ${formatDate(o.last_verified_at)}` : 'Not yet verified'}</span>
        </div>
      </div>
    </article>
  );
}
