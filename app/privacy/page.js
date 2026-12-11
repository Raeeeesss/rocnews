import Link from 'next/link';
import { PageHeader } from '@/components/ui/Primitives';
import Prose from '@/components/ui/Prose';

export const metadata = { title: 'Privacy', description: 'What RocNews collects, why, and your rights.', alternates: { canonical: '/privacy' } };

export default function PrivacyPage() {
  return (
    <>
      <PageHeader kicker="Legal" title="Privacy policy" description="Plain-language summary of how RocNews handles personal data. Effective December 2026." />
      <Prose>
        <h2>The short version</h2>
        <ul>
          <li>You can read RocNews without an account. We do not run advertising trackers or sell personal data.</li>
          <li>If you create an account we store what is needed to run it: your email, password hash (managed by our authentication provider), preferences, and the items you save, follow or track.</li>
          <li>You can delete your account and all associated data at any time from <Link href="/account">Account</Link>.</li>
        </ul>
        <h2>What we collect</h2>
        <table>
          <thead><tr><th>Data</th><th>Why</th><th>Kept</th></tr></thead>
          <tbody>
            <tr><td>Email and authentication data</td><td>Sign-in, security, account recovery</td><td>Until you delete your account</td></tr>
            <tr><td>Optional profile (name, country, role, startup stage)</td><td>Better recommendations</td><td>Until you change or delete it</td></tr>
            <tr><td>Preferences, follows, bookmarks, collections, tracked opportunities</td><td>The features you use</td><td>Until you delete them or your account</td></tr>
            <tr><td>Notifications</td><td>Alerts you asked for</td><td>Read notifications are deleted after 180 days</td></tr>
            <tr><td>Questions asked to Ask RocNews</td><td>Answering them</td><td>Not stored by RocNews after the answer is returned</td></tr>
            <tr><td>Corrections and contact messages</td><td>Reviewing and replying</td><td>As long as needed to resolve them</td></tr>
            <tr><td>Rate-limit counters (hashed keys, IP-based for anonymous use)</td><td>Abuse prevention</td><td>Deleted after 2 days</td></tr>
          </tbody>
        </table>
        <h2>Cookies</h2>
        <p>We use only strictly necessary cookies to keep you signed in. No advertising or cross-site tracking cookies.</p>
        <h2>Service providers</h2>
        <p>RocNews runs on infrastructure providers that process data on our behalf: hosting (Vercel), database and authentication (Supabase), AI processing for summaries and Ask RocNews (Anthropic — question text and public news content only), and email delivery when enabled (Resend). They process data under their own terms and security commitments.</p>
        <h2>Your rights</h2>
        <p>Depending on where you live — including under India’s Digital Personal Data Protection Act, 2023 and the EU/UK GDPR — you can access, correct, export or erase your personal data, and withdraw consent. Most of this is self-service in your account; for anything else, <Link href="/contact">contact us</Link>.</p>
        <h2>Security</h2>
        <p>Data is encrypted in transit. Access to your data is restricted at the database level by row-level security so each account can only read its own records. Staff access is limited and logged.</p>
        <h2>Children</h2>
        <p>RocNews is not directed at children under 13, and accounts are intended for users aged 18 or over (or the age of digital consent where you live).</p>
        <h2>Changes</h2>
        <p>We will post changes here and, for material changes, notify account holders.</p>
      </Prose>
    </>
  );
}
