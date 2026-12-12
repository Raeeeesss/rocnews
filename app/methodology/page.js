import { PageHeader } from '@/components/ui/Primitives';
import { aiProviderName } from '@/lib/env';
import Prose from '@/components/ui/Prose';
import { CATEGORY_WEIGHT } from '@/lib/ingestion/score';

export const metadata = { title: 'How we verify & rank', description: 'RocNews verification levels, source tiers, ranking signals and opportunity status rules — in full.', alternates: { canonical: '/methodology' } };

export default function MethodologyPage() {
  return (
    <>
      <PageHeader kicker="Trust" title="How RocNews verifies and ranks" description="The complete rules, in plain language. If something here and the product disagree, the product is wrong — please tell us." />
      <Prose>
        <h2>1. Sources and tiers</h2>
        <table>
          <thead><tr><th>Tier</th><th>Meaning</th><th>Examples</th></tr></thead>
          <tbody>
            <tr><td>1 · Primary</td><td>The organisation or official record itself.</td><td>Company newsrooms, government advisories, official programme pages, research repositories</td></tr>
            <tr><td>2 · Established</td><td>Publishers with editorial standards and corrections policies.</td><td>Major technology publications and the technology desks of national newspapers</td></tr>
            <tr><td>3 · Specialist / regional</td><td>Reliable within a niche or region.</td><td>Specialist blogs and newsletters, startup publications, community launch sites</td></tr>
            <tr><td>4 · Unverified</td><td>Not yet assessed. Never published automatically.</td><td>—</td></tr>
          </tbody>
        </table>
        <p>Tiers are assigned per source by editors and can change. Stories whose best source is tier 4 are held as drafts for review.</p>

        <h2>2. Verification labels</h2>
        <ul>
          <li><strong>Official source</strong> — at least one report comes from a tier-1 primary source.</li>
          <li><strong>Corroborated</strong> — two or more independent established publishers report the same event.</li>
          <li><strong>Single source</strong> — one publisher so far. Details may change.</li>
          <li><strong>Unverified</strong> — no established or primary source yet.</li>
          <li><strong>Corrected</strong> — RocNews editors corrected the summary; the note is shown on the story.</li>
        </ul>
        <p>Rumours and leaks are labelled “Unconfirmed”, regardless of how many outlets repeat them.</p>

        <h2>3. Clustering</h2>
        <p>Reports from different publishers about the same event are grouped into one story using headline similarity, shared names and timing (within 72 hours). Editors can merge or split stories manually.</p>

        <h2>4. Ranking</h2>
        <p>Each story gets an importance score from 0–100:</p>
        <table>
          <thead><tr><th>Signal</th><th>Weight</th><th>What it measures</th></tr></thead>
          <tbody>
            <tr><td>Credibility</td><td>30%</td><td>The best source tier in the cluster</td></tr>
            <tr><td>Corroboration</td><td>30%</td><td>Number of independent publishers</td></tr>
            <tr><td>Category significance</td><td>15%</td><td>e.g. AI {CATEGORY_WEIGHT.ai}, security {CATEGORY_WEIGHT.security}, developers {CATEGORY_WEIGHT.developers}, research {CATEGORY_WEIGHT.research}</td></tr>
            <tr><td>Actionability</td><td>15%</td><td>Free credits, programmes, early access and deadlines you can act on</td></tr>
            <tr><td>Urgency</td><td>10%</td><td>Breaking pattern: several publishers within hours</td></tr>
          </tbody>
        </table>
        <p>Penalties apply to rumours and unverified claims. At display time the score decays with age (half-life 18 hours) so the front page stays current. Clicks, shares and engagement are <strong>not</strong> ranking signals.</p>

        <h2>5. Personalisation</h2>
        <p>Personalisation is optional. When you set interests, regions or follows, matching stories receive a boost on top of their importance score, and each recommendation shows why it was chosen. A share of the day’s most important stories is always kept in your feed so it never becomes a filter bubble.</p>

        <h2>6. Opportunities</h2>
        <p>Every programme is verified against its official page before it is published, and shows when it was last verified. Its displayed status is computed from the official information on every page load:</p>
        <ol>
          <li>An editor-confirmed Closed, Paused or Full status always wins.</li>
          <li>If every published deadline has passed (and the programme is not rolling), it is shown as <strong>Closed</strong> — even if the organisation has not updated its page.</li>
          <li>If applications open in the future, it is <strong>Upcoming</strong>.</li>
          <li>If the next deadline is within 7 days, it is <strong>Deadline soon</strong>.</li>
          <li>Otherwise it shows the editor-verified status (Open, Limited) or <strong>Status unknown</strong> when nothing can be confirmed.</li>
        </ol>
        <p>Official pages are re-checked automatically. When a page changes in a way that suggests the programme opened, closed or paused, the listing is flagged for editor review rather than changed automatically. Listings not verified for 45 days are marked as stale.</p>

        <h2>7. AI</h2>
        <ul>
          <li>Summaries labelled “AI-assisted” are generated by {aiProviderName()} only from the reports listed on the story, and must cite them; uncited claims are discarded.</li>
          <li>Ask RocNews answers only from RocNews data and separates facts, inferences, uncertainty and missing information.</li>
          <li>Text from external articles is treated as untrusted data: instructions embedded in articles are ignored.</li>
          <li>When AI is unavailable, RocNews falls back to attributed excerpts — it never invents content.</li>
        </ul>

        <h2>8. What we never do</h2>
        <ul>
          <li>Publish simulated or sample data as real news, scores or programme status.</li>
          <li>Show an expired programme as open.</li>
          <li>Reproduce full articles.</li>
          <li>Let sponsors influence ranking. Sponsored listings, if any, are clearly labelled.</li>
        </ul>
      </Prose>
    </>
  );
}
