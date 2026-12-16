import Link from '@/components/ui/Link';
import { PageHeader } from '@/components/ui/Primitives';
import Prose from '@/components/ui/Prose';

export const metadata = {
  title: 'Refund and cancellation policy',
  description: 'How to cancel a RocNews subscription and when refunds are given.',
  alternates: { canonical: '/refunds' },
};

export default function RefundsPage() {
  return (
    <>
      <PageHeader kicker="Legal" title="Refund and cancellation policy" description="Effective December 2026." />
      <Prose>
        <h2>Cancelling</h2>
        <p>
          You can cancel at any time from <Link href="/account/billing">Account → Billing</Link> → Manage subscription. Cancelling stops the next renewal. You keep
          full access until the end of the period you have already paid for, and you will not be charged again.
        </p>
        <h2>Refunds</h2>
        <ul>
          <li>
            <strong>First payment:</strong> if RocNews isn’t for you, ask for a refund within 7 days of your first payment and we will refund it in full.
          </li>
          <li>
            <strong>Renewals:</strong> if you forgot to cancel, ask within 7 days of the renewal and we will refund that renewal, as long as RocNews hasn’t been used
            since it renewed.
          </li>
          <li>
            <strong>Billing errors:</strong> duplicate or incorrect charges are always refunded.
          </li>
          <li>Partial months are otherwise not refunded; cancelling keeps your access until the end of the paid period instead.</li>
        </ul>
        <p>
          Where the law of your country gives you further rights, such as a statutory right to cancel a digital service, those rights apply in addition to this
          policy.
        </p>
        <h2>How to ask</h2>
        <p>
          Use the <Link href="/contact">contact form</Link> with the email address on your account and the date of the charge. Card refunds are issued through Dodo
          Payments, our merchant of record, and refunds of payments in rupees through Cashfree Payments, in both cases to the original payment method. Banks usually take 5–10
          business days to show a refund.
        </p>
        <h2>Service problems</h2>
        <p>If RocNews is unavailable for an extended period, we will extend affected subscriptions or refund the affected time on request.</p>
      </Prose>
    </>
  );
}
