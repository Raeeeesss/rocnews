import Link from 'next/link';
import Wordmark from './Wordmark';

const COLS = [
  { title: 'Read', links: [['/latest', 'Live feed'], ['/opportunities', 'Act now'], ['/brief', 'Daily brief'], ['/ask', 'Ask RocNews'], ['/topics', 'Companies & topics']] },
  { title: 'Trust', links: [['/methodology', 'How we verify & rank'], ['/sources', 'Sources'], ['/corrections', 'Corrections'], ['/contact', 'Contact']] },
  { title: 'RocNews', links: [['/pricing', 'Pricing'], ['/about', 'About'], ['/terms', 'Terms'], ['/privacy', 'Privacy'], ['/refunds', 'Refunds & cancellation']] },
];

/** compact: visitor footer on a paywalled site (no tab bar to clear, no links into the paid feed). */
export default function Footer({ compact = false }) {
  const cols = compact ? COLS.slice(1) : COLS;
  return (
    <footer className={`mt-16 border-t border-line pt-10 lg:pb-12 ${compact ? 'pb-12' : 'pb-28'}`}>
      <div className="container-page grid gap-8 sm:grid-cols-2 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <Wordmark />
          <p className="mt-3 max-w-xs text-[14px] leading-relaxed text-muted">
            Tech news the moment it breaks, and the free credits, betas and programmes you can act on.
          </p>
          <p className="mt-3 text-[12px] font-semibold text-ink-2">A Rocduert product.</p>
        </div>
        {cols.map((c) => (
          <div key={c.title}>
            <div className="kicker mb-3">{c.title}</div>
            <ul className="space-y-2 text-[14px]">
              {c.links.map(([href, label]) => (
                <li key={href}>
                  <Link href={href} className="text-ink-2 hover:text-green">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <p className="container-page mt-8 text-[12px] leading-relaxed text-muted">
        RocNews links to and briefly quotes original reporting with attribution; headlines and excerpts belong to their publishers. Summaries marked
        “AI-assisted” are generated from the cited sources and may contain errors. Always check the source links.
      </p>
    </footer>
  );
}
