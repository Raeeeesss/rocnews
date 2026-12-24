import Link from '@/components/ui/Link';
import { PageHeader } from '@/components/ui/Primitives';
import Prose from '@/components/ui/Prose';
import { BOT_NAME, botUserAgent } from '@/lib/env';

export const metadata = { title: 'About', description: 'RocNews is a technology news service by Rocduert: AI, apps, developer tools, devices, security and startups from 130 sources, plus free credits and startup programmes.', alternates: { canonical: '/about' } };

export default function AboutPage() {
  return (
    <>
      <PageHeader kicker="About" title="Tech news before you miss it." description="RocNews follows AI, apps, developer tools, devices, security and startups, and tells you the moment something matters." />
      <Prose>
        <p>
          Most news products are built to keep you scrolling. RocNews is built to help you act: to hear about the free AI credits, early-access invites, betas and startup programmes while they are still open, to know when a feature starts rolling out, and to see which tech stories genuinely matter and how confident you can be in them.
        </p>
        <h2>What makes it different</h2>
        <ul>
          <li><strong>Importance over popularity.</strong> Stories are ranked by source credibility, independent corroboration, category significance and urgency — never by clicks alone. Every story page explains why it is ranked where it is.</li>
          <li><strong>Every source shown.</strong> We cluster reports of the same event and show all of them, best source first, with a verification label (official source, corroborated, single source, unverified).</li>
          <li><strong>Opportunities with a lifecycle.</strong> Startup programmes and schemes are tracked from announcement to close. Their status is computed from official deadlines on every page load, and we keep a timeline of every change.</li>
          <li><strong>Tech only, global and Indian.</strong> AI, apps and platforms, developer tools, devices, security, startups and the tech industry, with a dedicated India section and eligibility filters for Indian founders. No politics, sport or celebrity news.</li>
          <li><strong>Alerts the moment it happens.</strong> Official newsrooms and changelogs are checked every few minutes, and push alerts reach your phone or computer for what you choose to follow.</li>
          <li><strong>AI that cites its work.</strong> AI is used to summarise and to answer questions only from RocNews sources, with citations, and with facts kept separate from inference.</li>
        </ul>
        <h2>What RocNews is not</h2>
        <p>RocNews does not republish full articles, does not write original reporting, and is not financial, legal or investment advice. Always read the original reporting and official programme pages before acting.</p>
        <h2>Trust</h2>
        <p>
          Read <Link href="/methodology">how we verify and rank</Link>, browse the <Link href="/sources">source directory</Link>, see the <Link href="/corrections">corrections log</Link>, or <Link href="/contact">contact us</Link> to report an error or request a takedown.
        </p>
        <h2 id="crawler">For publishers: our crawler</h2>
        <p>
          RocNews collects headlines and short summaries from publicly offered RSS/Atom feeds, sitemaps and documented public APIs. Our fetcher identifies itself as <code>{BOT_NAME}</code> with the user agent:
        </p>
        <p><code className="break-all text-[13px]">{botUserAgent()}</code></p>
        <ul>
          <li>It honours <code>robots.txt</code> for feeds and pages, uses conditional requests (ETag / Last-Modified) and backs off on errors. Where a newsroom publishes a sitemap instead of a feed, each new or edited page is fetched once, for its title, description and date only.</li>
          <li>It stores only the headline, link, publication time and a short excerpt (at most a few hundred characters) — never full article text — and always links back to you.</li>
          <li>Official programme pages are checked at most twice a day for changes to their status and deadlines.</li>
        </ul>
        <p>To opt out, disallow <code>{BOT_NAME}</code> in your robots.txt or <Link href="/contact?kind=takedown">send a takedown request</Link>; we act on requests promptly.</p>
        <h2>Who makes it</h2>
        <p>RocNews is a Rocduert product.</p>
      </Prose>
    </>
  );
}
