import Link from 'next/link';
import { getSession, redirectForDevice } from '@/lib/auth';
import { readingAccess } from '@/lib/billing/access';
import { availablePlans } from '@/lib/billing/plans';
import PricingCard from '@/components/billing/PricingCard';
import Faq from '@/components/marketing/Faq';
import Icon from '@/components/ui/Icon';
import { Notice } from '@/components/ui/Primitives';

export const metadata = {
  title: 'Pricing',
  description: 'RocNews costs $1 a month: every important tech story within minutes, the act-now feed and instant alerts. Cancel any time.',
  alternates: { canonical: '/pricing' },
};

const STEPS = [
  ['user', 'Create your account', 'Email and password, or a sign-in link.'],
  ['lock', 'Subscribe securely', 'Checkout is hosted by Dodo Payments. RocNews never sees your card.'],
  ['download', 'Install the app', 'Add RocNews to your home screen or desktop in one tap.'],
  ['bell', 'Choose your alerts', 'Everything, only the important stories, or only what you can act on.'],
];

export default async function PricingPage({ searchParams }) {
  const sp = await searchParams;
  const plan = ['monthly', 'yearly'].includes(sp?.plan) ? sp.plan : null;
  const user = redirectForDevice(await getSession(), plan ? `/pricing?plan=${plan}` : '/pricing');
  const access = user ? await readingAccess(user) : null;
  const plans = availablePlans();
  const current = access?.reason === 'subscribed' ? 'active' : null;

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
        {user && plan && !current && plans.length > 0 && <Notice tone="ok">Your account is ready. Choose Subscribe below to open secure checkout.</Notice>}
        {access?.reason === 'lapsed' && <Notice tone="warn">Your subscription has ended. Subscribe again to keep reading.</Notice>}
        {access?.reason === 'staff' && <Notice tone="info">You have staff access, so no subscription is needed.</Notice>}
      </div>

      <div className="mt-8 grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_400px]">
        <div className="space-y-12">
          <section>
            <h2 className="text-[22px] font-bold tracking-tight">How it works</h2>
            <ol className="mt-5 grid gap-5 sm:grid-cols-2">
              {STEPS.map(([icon, title, text], i) => (
                <li key={title} className="flex gap-3">
                  <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-green-soft text-green">
                    <Icon name={icon} size={19} />
                    <span className="mono absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-ink text-[10.5px] font-bold text-paper">{i + 1}</span>
                  </span>
                  <span>
                    <span className="block text-[15px] font-bold">{title}</span>
                    <span className="block text-[14px] leading-relaxed text-muted">{text}</span>
                  </span>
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
        <div className="lg:sticky lg:top-[84px]">
          <PricingCard plans={plans} signedIn={Boolean(user)} current={current} />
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
