import Link from '@/components/ui/Link';
import { PageHeader } from '@/components/ui/Primitives';
import Prose from '@/components/ui/Prose';
import { TRIAL_DAYS } from '@/lib/billing/trial';

export const metadata = { title: 'Terms of use', description: 'The terms for using RocNews.', alternates: { canonical: '/terms' } };

export default function TermsPage() {
  return (
    <>
      <PageHeader kicker="Legal" title="Terms of use" description="Effective December 2026." />
      <Prose>
        <h2>1. The service</h2>
        <p>RocNews aggregates headlines, short excerpts and links from third-party publishers, tracks publicly announced opportunities, and provides tools to organise and be alerted about them. RocNews is a Rocduert product.</p>
        <h2>2. Third-party content</h2>
        <p>Headlines, excerpts and linked articles belong to their publishers. RocNews displays limited excerpts with attribution and links to the original. Publishers can request removal through our <Link href="/contact?kind=takedown">takedown form</Link>.</p>
        <h2>3. No professional advice</h2>
        <p>Content on RocNews — including AI-assisted summaries, answers, opportunity listings and deadlines — is for information only. It is not financial, investment, legal or tax advice. Programme terms, eligibility and deadlines are set by their organisers and can change without notice: always confirm on the official page before applying or relying on them.</p>
        <h2>4. AI features</h2>
        <p>AI-assisted summaries and answers are generated from the sources cited and can contain errors or omissions. They are labelled, and the original sources prevail.</p>
        <h2>5. Your account</h2>
        <p>Keep your credentials secure. You are responsible for activity on your account. We may suspend accounts that abuse the service (automated scraping, attempts to bypass rate limits or security, or unlawful use).</p>
        <h2>6. Subscription and payment</h2>
        <p>Every new account can read RocNews free for {TRIAL_DAYS} days, without a card; nothing is charged when they end. After that, reading requires a paid subscription. The price is shown on the <Link href="/pricing">pricing page</Link> before you pay. If you subscribe by card while your free days are running, nothing is charged until they end; the first payment is then taken automatically unless you cancel before. Card subscriptions renew automatically at the end of each billing period until you cancel. Payments in rupees are paid ahead and never renew by themselves: each one is a one-time payment for one month or one year (plus {TRIAL_DAYS} extra days on a first payment).</p>
        <p>If you pay by card, your purchase is processed by Dodo Payments, which acts as the merchant of record and reseller of RocNews subscriptions. Dodo Payments handles payment, invoicing and any applicable sales tax, and your purchase is also subject to its buyer terms.</p>
        <p>If you pay in rupees in India, you buy from RocNews and the payment is processed by Cashfree Payments, a payment gateway. You pay by UPI, card, net banking or wallet on Cashfree’s page. Nothing is taken by itself: you get a reminder a few days before your time ends, and if you pay again before then, the new month or year is added after the date you have already paid for.</p>
        <p>You can cancel at any time from Account → Billing. Cancelling stops future renewals; you keep access until the end of the period already paid for. Refunds are described in the <Link href="/refunds">refund and cancellation policy</Link>.</p>
        <h2>7. One device per subscription</h2>
        <p>A subscription is for one person and works on one device at a time. Signing in on a new device signs the previous device out. To prevent account sharing, an account can move to a new device a limited number of times in a rolling 30-day period; the current limit is shown when you switch.</p>
        <h2>8. Acceptable use</h2>
        <ul>
          <li>Do not scrape or bulk-download RocNews content beyond personal use or the documented API limits.</li>
          <li>Do not submit false corrections, spam or unlawful content through our forms.</li>
          <li>Do not attempt to access other users’ data or staff areas.</li>
          <li>Do not share your account or work around the one-device limit.</li>
        </ul>
        <h2>9. Availability and liability</h2>
        <p>We work to keep RocNews accurate and available but provide it “as is”. To the extent permitted by law, we are not liable for losses arising from reliance on information shown, missed deadlines, or service interruptions.</p>
        <h2>10. Changes</h2>
        <p>We may update these terms; continued use after changes means you accept them. Material changes, including price changes, will be announced to subscribers in advance; a price change applies from your next renewal after the notice.</p>
        <h2>11. Contact</h2>
        <p>Questions about these terms: <Link href="/contact">contact us</Link>.</p>
      </Prose>
    </>
  );
}
