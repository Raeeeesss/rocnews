import Link from '@/components/ui/Link';
import { redirect } from 'next/navigation';
import { requireUser, safeNext } from '@/lib/auth';
import { getSubscription, grantsAccess } from '@/lib/billing/access';
import { isPrepaidYear, planDetails } from '@/lib/billing/plans';
import { cashfreeConfigured, paywallEnabled } from '@/lib/env';
import { formatDate } from '@/lib/format';
import CancelAutopayButton from '@/components/billing/CancelAutopayButton';
import PortalButton from '@/components/billing/PortalButton';
import Icon from '@/components/ui/Icon';
import { Notice, PageHeader } from '@/components/ui/Primitives';
import SideLayout, { AsideBox } from '@/components/ui/SideLayout';
import SideNav from '@/components/ui/SideNav';
import { ACCOUNT_LINKS } from '@/components/site/page-menus';
import { TRIAL_DAYS } from '@/lib/billing/trial';

export const metadata = { title: 'Billing', robots: { index: false } };

const STATUS = {
  active: { label: 'Active', tone: 'text-green' },
  pending: { label: 'Waiting for payment', tone: 'bg-blue-soft text-blue' },
  past_due: { label: 'Payment overdue', tone: 'text-amber' },
  on_hold: { label: 'On hold', tone: 'text-amber' },
  paused: { label: 'Paused', tone: 'text-ink-2' },
  cancelled: { label: 'Cancelled', tone: 'text-ink-2' },
  failed: { label: 'Payment failed', tone: 'text-red' },
  expired: { label: 'Ended', tone: 'text-muted' },
};

function periodLine(sub) {
  const end = sub.current_period_end ? formatDate(sub.current_period_end) : null;
  if (!end) return null;
  if (isPrepaidYear(sub)) {
    return grantsAccess(sub.status, sub.current_period_end)
      ? `Paid by UPI. You can read until ${end}. Nothing is taken again; renew then if you like.`
      : `Your year ended on ${end}.`;
  }
  const upi = sub.provider === 'cashfree';
  if (upi && sub.status === 'active') return `Next payment of ₹99 on ${end}, by UPI AutoPay. Your bank tells you a day before.`;
  if (upi && sub.status === 'cancelled' && grantsAccess(sub.status, sub.current_period_end)) return `AutoPay cancelled. You can keep reading until ${end}, and nothing more will be taken.`;
  if (upi && sub.status === 'on_hold') return `The last UPI AutoPay payment did not go through. You can read until ${end}.`;
  if (sub.status === 'active' && sub.cancel_at_period_end) return `Cancelled. You can keep reading until ${end}, and you won’t be charged again.`;
  if (sub.status === 'active') return `Renews on ${end}.`;
  if (sub.status === 'past_due') return `Your last payment didn’t go through. Update your payment method before ${end} to keep reading.`;
  if (sub.status === 'on_hold') return `Renewal is on hold because a payment failed. Update your payment method to continue. Access until ${end}.`;
  if (grantsAccess(sub.status, sub.current_period_end)) return `Access until ${end}.`;
  return `Ended on ${end}.`;
}

export default async function BillingPage({ searchParams }) {
  const sp = await searchParams;
  // Checkouts started before the payment step moved to /subscribe come back here.
  if (sp?.checkout === 'done') redirect('/subscribe?checkout=done');
  const user = await requireUser('/account/billing');
  const sub = await getSubscription(user.id);
  const covered = Boolean(sub && grantsAccess(sub.status, sub.current_period_end));
  const staff = user.role === 'editor' || user.role === 'admin';
  const next = sp?.next ? safeNext(String(sp.next)) : null;
  const prepaid = isPrepaidYear(sub);
  const plan = planDetails(sub);
  const status = !sub
    ? null
    : prepaid
      ? covered
        ? { label: 'Paid', tone: 'text-green' }
        : STATUS.expired
      : STATUS[sub.status] || { label: sub.status, tone: 'text-ink-2' };
  const rupees = cashfreeConfigured() ? ' (₹99 in India)' : '';
  const autopay = sub?.provider === 'cashfree' && sub.plan === 'monthly' && ['active', 'on_hold', 'pending'].includes(sub.status) && cashfreeConfigured();

  return (
    <>
      <PageHeader kicker="Account" title="Billing" description="Your RocNews subscription, payments and invoices." />
      <SideLayout
        nav={<SideNav title="Your RocNews" links={ACCOUNT_LINKS} />}
        aside={
          <AsideBox title="How billing works">
            <p>Card payments are handled by Dodo Payments, our merchant of record. UPI payments in India are handled by Cashfree Payments. RocNews never sees or stores your card or bank details.</p>
            <p>Cancelling stops the next renewal; you keep access until the end of the period you paid for.</p>
            <p className="flex flex-wrap gap-x-3">
              <Link href="/refunds" className="link">Refund policy</Link>
              <Link href="/contact" className="link">Contact us</Link>
            </p>
          </AsideBox>
        }
      >
        <div className="space-y-6">
        {staff && <Notice tone="info">You have staff access, so no subscription is needed.</Notice>}

        {sub ? (
          <section className="card p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="kicker">Your plan</div>
                <div className="mt-1 text-[22px] font-bold tracking-tight">
                  RocNews {plan?.label || ''}{' '}
                  {plan && (
                    <span className="text-[15px] font-medium text-muted">
                      · {plan.price} / {plan.per}
                    </span>
                  )}
                </div>
              </div>
              <span className={`text-[12px] font-bold uppercase tracking-[0.06em] ${status.tone}`}>{status.label}</span>
            </div>
            {periodLine(sub) && <p className="mt-3 text-[14.5px] text-ink-2">{periodLine(sub)}</p>}
            <div className="mt-5 flex flex-wrap items-center gap-3">
              {sub.provider === 'dodo' && sub.customer_id && <PortalButton label={covered ? 'Manage subscription' : 'Payment history'} />}
              {autopay && <CancelAutopayButton until={sub.current_period_end ? formatDate(sub.current_period_end) : null} />}
              {covered && next && (
                <Link href={next} className="btn-primary">
                  Continue reading <Icon name="arrow-right" size={16} />
                </Link>
              )}
            </div>
            {covered && sub.provider === 'dodo' && (
              <p className="mt-4 text-[13px] text-muted">
                Change your card, download invoices or cancel in the billing portal, run by Dodo Payments. Cancelling stops the next renewal; you keep access until the date above.
              </p>
            )}
            {autopay && (
              <p className="mt-4 text-[13px] text-muted">
                You can also stop AutoPay in your UPI app (look for AutoPay or Mandates). Receipts for UPI payments come from Cashfree Payments by email.
              </p>
            )}
          </section>
        ) : (
          !staff && <p className="text-[14.5px] text-muted">You don’t have a subscription yet.</p>
        )}

        {!covered && !staff && (
          <div>
            {paywallEnabled() && <p className="mb-3 text-[15px] text-ink-2">A subscription is needed to read RocNews: {sub ? `$1 a month${rupees}` : `${TRIAL_DAYS} days free, then $1 a month${rupees}`}, cancel any time.</p>}
            <Link href={next ? `/subscribe?next=${encodeURIComponent(next)}` : '/subscribe'} className="btn-primary h-12 !px-6 !text-[15px]">
              Choose a plan <Icon name="arrow-right" size={16} />
            </Link>
          </div>
        )}

        <p className="text-[13px] text-muted">
          See the <Link href="/refunds" className="link">refund and cancellation policy</Link>. Billing problem? <Link href="/contact" className="link">Contact us</Link>.
        </p>
        </div>
      </SideLayout>
    </>
  );
}
