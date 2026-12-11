import Link from 'next/link';
import { shortAgo } from '@/lib/format';
import { CATEGORY_LABELS } from '@/lib/sections';
import Icon, { CategoryGlyph } from '@/components/ui/Icon';
import { LiveBadge } from '@/components/ui/Primitives';
import { SignalChips } from '@/components/news/Badges';
import PricingCard from '@/components/billing/PricingCard';
import Faq from './Faq';

const FEATURES = [
  ['bolt', 'Act now', 'Free credits, startup programmes, early-access invites and betas in one feed, with the deadline next to each. The kind of offer most people hear about after it closes.'],
  ['bell', 'Alerts the moment it happens', 'Push notifications to your phone or computer for the things you choose: everything, the important stories, or only what you can act on.'],
  ['live', 'Checked every few minutes', 'Official newsrooms from OpenAI, Anthropic, Google, Meta, Apple and Microsoft, plus the best tech publications and developer changelogs.'],
  ['shield', 'Every source shown', 'Each story links to its original reporting and says whether it is official, corroborated or still a single report.'],
  ['brief', 'Daily brief', 'The ten things worth knowing today, in five minutes, without the repeats.'],
  ['india', 'India tech, built in', 'Indian startups, apps and policy alongside global news, and a filter for programmes open to Indian founders.'],
];


/**
 * Landing page for visitors. Everything shown as "live" comes from the
 * database at request time; nothing here is sample or simulated data.
 */
export default function Landing({ stats, latest, actionable, plans }) {
  return (
    <div className="pb-6">
      <section className="container-page pt-10 sm:pt-16">
        <div className="max-w-3xl rise">
          <LiveBadge label={stats.latest ? `Updated ${shortAgo(stats.latest)} ago` : 'Live'} />
          <h1 className="mt-5 text-[36px] font-bold leading-[1.08] tracking-tight sm:text-[52px]">
            Tech news before <span className="text-green">you miss it.</span>
          </h1>
          <p className="mt-4 max-w-2xl text-[17px] leading-relaxed text-ink-2">
            Every important AI, app, developer and security story within minutes, plus the free credits, betas and startup programmes most people
            only hear about after they close.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Link href="/signup?next=%2Fpricing" className="btn-primary h-11 !px-6 text-[15px]">
              Start for $1 a month <Icon name="arrow-right" size={16} />
            </Link>
            <Link href="/signin" className="btn-ghost h-11 !px-4 text-[15px]">I already have an account</Link>
          </div>
          <p className="mt-3 text-[13px] text-muted">Cancel any time · No ads · Works as an app on your phone and computer</p>
        </div>
      </section>

      <section className="container-page mt-12">
        <div className="card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-3">
            <div className="flex items-center gap-2 text-[14px] font-semibold">
              <span className="live-dot" aria-hidden /> Right now on RocNews
            </div>
            <div className="mono text-[12px] text-muted">
              {stats.stories} stories in 24 h · {stats.sources} sources
            </div>
          </div>
          <ul className="divide-y divide-line">
            {latest.map((s) => (
              <li key={s.id} className="flex items-start gap-3 px-5 py-3">
                <CategoryGlyph category={s.category} size={28} className="mt-0.5" />
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-semibold leading-snug">{s.headline}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2 text-[12.5px] text-muted">
                    <span className="font-semibold text-ink-2">{CATEGORY_LABELS[s.category]}</span>
                    <span>{s.lead_publisher}</span>
                    <time dateTime={new Date(s.first_published_at).toISOString()} className="text-faint">{shortAgo(s.first_published_at)}</time>
                  </div>
                </div>
              </li>
            ))}
            {!latest.length && <li className="px-5 py-6 text-[14px] text-muted">The first stories are being collected. Check back in a few minutes.</li>}
          </ul>
          <div className="border-t border-line bg-paper-2/60 px-5 py-2.5 text-[12.5px] text-muted">Headlines belong to their publishers. Subscribers get the full feed with sources, summaries and alerts.</div>
        </div>
      </section>

      {actionable.length > 0 && (
        <section className="container-page mt-14">
          <div className="kicker">From the last 7 days</div>
          <h2 className="mt-1 text-[24px] font-bold tracking-tight">Things you could have acted on</h2>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {actionable.map((s) => (
              <div key={s.id} className="card p-4">
                <SignalChips signals={s.signals} max={2} />
                <p className="mt-2 text-[15px] font-semibold leading-snug">{s.headline}</p>
                <p className="mt-1.5 text-[12.5px] text-muted">
                  {s.lead_publisher} · <time dateTime={new Date(s.first_published_at).toISOString()}>{shortAgo(s.first_published_at)}</time>
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="container-page mt-14">
        <h2 className="text-[24px] font-bold tracking-tight">What you get</h2>
        <div className="mt-5 grid gap-x-8 gap-y-7 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(([icon, title, text]) => (
            <div key={title}>
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-green-soft text-green">
                <Icon name={icon} size={20} />
              </span>
              <h3 className="mt-3 text-[16px] font-bold">{title}</h3>
              <p className="mt-1 text-[14.5px] leading-relaxed text-muted">{text}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="pricing" className="container-page mt-16 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_400px]">
        <div>
          <Faq />
          <p className="mt-4 text-[13.5px] text-muted">
            More in our <Link href="/terms" className="link">terms</Link>, <Link href="/refunds" className="link">refund policy</Link> and{' '}
            <Link href="/privacy" className="link">privacy policy</Link>.
          </p>
        </div>
        <PricingCard plans={plans} signedIn={false} />
      </section>
    </div>
  );
}
