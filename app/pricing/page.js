import Link from '@/components/ui/Link';
import { redirect } from 'next/navigation';
import { getSession, redirectForDevice, safeNext } from '@/lib/auth';
import { readingAccess } from '@/lib/billing/access';
import { indiaPlans } from '@/lib/billing/cashfree';
import { availablePlans } from '@/lib/billing/plans';
import PricingCard from '@/components/billing/PricingCard';
import Faq from '@/components/marketing/Faq';
import { Notice } from '@/components/ui/Primitives';
import { TRIAL_DAYS } from '@/lib/billing/trial';

export const metadata = {
  title: 'Pricing',
  description: `Try RocNews free for ${TRIAL_DAYS} days, then $1 a month: every important tech story within minutes, the act-now feed and instant alerts. Cancel any time.`,
  alternates: { canonical: '/pricing' },
};

// The real order a new reader goes through (account, payment, set-up).
const steps = (upi) => [
  ['Create your account', 'Just your email and a password.'],
  [
    'Start your free trial',
    upi
      ? `${TRIAL_DAYS} days free, on a secure page run by Dodo Payments, then $1 a month; cancel before and you pay nothing. In India, pay ahead in rupees through Cashfree Payments: ₹99 for a month or ₹999 for a year, with ${TRIAL_DAYS} extra days the first time.`
      : `${TRIAL_DAYS} days free, on a secure page run by Dodo Payments. Then $1 a month; cancel before and you pay nothing.`,
  ],
  ['Set up the app', 'Pick your topics, add RocNews to your Home Screen and turn on notifications.'],
];

export default async function PricingPage({ searchParams }) {
  const sp = await searchParams;
  const plan = ['monthly', 'yearly'].includes(sp?.plan) ? sp.plan : null;
  const user = redirectForDevice(await getSession(), plan ? `/pricing?plan=${plan}` : '/pricing');
  const access = user ? await readingAccess(user) : null;
  const plans = availablePlans();
  const upiPlans = indiaPlans();
  const STEPS = steps(upiPlans.length > 0);
  const current = access?.reason === 'subscribed' ? 'active' : null;
  // Signed in without a subscription: the payment step is the page for that.
  if (user && access && !access.ok && plans.length) {
    const query = new URLSearchParams({ ...(plan ? { plan } : {}), ...(sp?.next ? { next: safeNext(String(sp.next)) } : {}) }).toString();
    redirect(query ? `/subscribe?${query}` : '/subscribe');
  }

  return (
    <div className="container-page py-8 sm:py-12">
      <div className="max-w-2xl">
        <div className="kicker">Pricing</div>
        <h1 className="mt-2 text-[32px] font-bold leading-tight tracking-tight sm:text-[40px]">One plan. Every tech story that matters, the moment it happens.</h1>
        <p className="mt-3 text-[16px] leading-relaxed text-muted">
          AI launches, app updates rolling out, developer tools, security alerts, and the free credits and programmes most people find out about too late.
        </p>
      </div>

      <div className="mt-6 max-w-2xl space-y-3">
        {sp?.next && !user && <Notice tone="info">RocNews is for subscribers. Create an account or sign in to continue.</Notice>}
        {access?.reason === 'staff' && <Notice tone="info">You have staff access, so no subscription is needed.</Notice>}
      </div>

      <div className="mt-8 grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_400px]">
        <div className="space-y-12">
          <section>
            <h2 className="border-t-[3px] border-ink pt-3 text-[15px] font-extrabold uppercase tracking-[0.05em]">How it works</h2>
            <ol className="mt-4 grid gap-x-8 gap-y-5 sm:grid-cols-3">
              {STEPS.map(([title, text], i) => (
                <li key={title} className="border-t border-line pt-3">
                  <span className="mono block text-[12px] font-bold text-green">{String(i + 1).padStart(2, '0')}</span>
                  <span className="headline mt-1 block text-[19px] leading-tight">{title}</span>
                  <span className="mt-1 block text-[14px] leading-relaxed text-muted">{text}</span>
                </li>
              ))}
            </ol>
          </section>
          <Faq />
          <p className="text-[13.5px] text-muted">
            Read the <Link href="/terms" className="link">terms</Link>, <Link href="/refunds" className="link">refund and cancellation policy</Link> and{' '}
            <Link href="/privacy" className="link">privacy policy</Link>. Questions? <Link href="/contact" className="link">Contact us</Link>.
          </p>
        </div>
        {/* On phones the price and the button come first, before the explanations. */}
        <div className="order-first lg:sticky lg:top-[84px] lg:order-none">
          <PricingCard plans={plans} upiPlans={upiPlans} signedIn={Boolean(user)} current={current} />
          {!user && (
            <p className="mt-3 text-center text-[13.5px] text-muted">
              Already subscribed? <Link href="/signin" className="link">Sign in</Link>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
