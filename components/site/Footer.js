import Link from '@/components/ui/Link';
import Wordmark from './Wordmark';
import EffectsToggle from './EffectsToggle';

const COLS = [
  { title: 'Read', links: [['/latest', 'Latest'], ['/opportunities', 'Act now'], ['/brief', 'Daily brief'], ['/ask', 'Ask RocNews'], ['/topics', 'Companies & topics']] },
  { title: 'Trust', links: [['/methodology', 'How we verify & rank'], ['/sources', 'Sources'], ['/corrections', 'Corrections'], ['/contact', 'Contact']] },
  { title: 'RocNews', links: [['/pricing', 'Pricing'], ['/about', 'About'], ['/terms', 'Terms'], ['/privacy', 'Privacy'], ['/refunds', 'Refunds & cancellation']] },
];

/** compact: visitor footer on a paywalled site (no tab bar to clear, no links into the paid feed). */
export default function Footer({ compact = false }) {
  const cols = compact ? COLS.slice(1) : COLS;
  return (
    <footer className={`mt-16 border-t-[3px] border-ink pt-8 lg:pb-12 ${compact ? 'pb-12' : 'pb-28'}`}>
      <div className="container-page grid gap-8 sm:grid-cols-2 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <Wordmark size="sm" />
          <p className="mt-3 max-w-xs text-[14px] leading-relaxed text-muted">
            Tech news the moment it breaks, and the free credits, betas and programmes you can act on.
          </p>
          <p className="mt-3 text-[12px] font-semibold text-ink-2">A Rocduert product.</p>
        </div>
        {cols.map((c) => (
          <div key={c.title}>
            <div className="mb-3 text-[12px] font-bold uppercase tracking-[0.06em] text-ink">{c.title}</div>
            <ul className="space-y-2 text-[14px]">
              {c.links.map(([href, label]) => (
                <li key={href}>
                  <Link href={href} className="text-ink-2 hover:text-ink hover:underline">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <p className="container-page mt-8 border-t border-line pt-5 text-[12px] leading-relaxed text-muted">
        RocNews links to and briefly quotes original reporting with attribution; headlines, excerpts and pictures belong to their publishers, and
        topic photos are credited on <Link href="/about/image-credits" className="underline">Image credits</Link>. Summaries marked
        “AI-assisted” are generated from the cited sources and may contain errors. Always check the source links.{' '}
        <EffectsToggle />
      </p>
    </footer>
  );
}
