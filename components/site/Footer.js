import Link from 'next/link';
import Wordmark from './Wordmark';

const COLS = [
  { title: 'Sections', links: [['/latest', 'Live'], ['/ai', 'AI'], ['/apps', 'Apps'], ['/developers', 'Developers'], ['/security', 'Security'], ['/india', 'India tech']] },
  { title: 'Act', links: [['/opportunities', 'Opportunities'], ['/opportunities?sort=deadline', 'Deadlines'], ['/tools', 'Tools & models'], ['/research', 'Research'], ['/brief', 'Daily brief'], ['/ask', 'Ask RocNews']] },
  { title: 'Trust', links: [['/methodology', 'How we verify & rank'], ['/sources', 'Source directory'], ['/corrections', 'Corrections'], ['/contact', 'Contact & takedowns']] },
  { title: 'RocNews', links: [['/about', 'About'], ['/privacy', 'Privacy'], ['/terms', 'Terms'], ['/topics', 'Topics & companies']] },
];

export default function Footer() {
  return (
    <footer className="mt-16 border-t border-line bg-paper-2/60 pb-24 sm:pb-10">
      <div className="container-page grid gap-8 py-10 sm:grid-cols-2 lg:grid-cols-6">
        <div className="lg:col-span-2">
          <Wordmark />
          <p className="mt-3 max-w-xs text-sm text-muted">Know what matters. Before you miss it. Tech news the moment it breaks — and the free credits, betas and programmes you can act on.</p>
          <p className="mt-4 text-xs font-semibold text-ink-2">A Rocduert product.</p>
        </div>
        {COLS.map((c) => (
          <div key={c.title}>
            <div className="kicker mb-3">{c.title}</div>
            <ul className="space-y-2 text-sm">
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
      <div className="container-page border-t border-line pt-5 text-xs leading-relaxed text-muted">
        RocNews links to and briefly quotes original reporting with attribution; headlines and excerpts belong to their publishers. Summaries
        marked “AI-assisted” are generated from the cited sources and may contain errors — always check the source links.
      </div>
    </footer>
  );
}
