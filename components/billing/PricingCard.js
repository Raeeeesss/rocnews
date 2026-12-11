import Link from 'next/link';
import Icon from '@/components/ui/Icon';
import CheckoutButton from './CheckoutButton';

const INCLUDED = [
  ['bolt', 'Act-now feed: free credits, early access, betas and deadlines'],
  ['bell', 'Instant push alerts on your phone or computer'],
  ['live', 'Every AI, app, developer and security story, checked every few minutes'],
  ['shield', 'Every source shown, with verification labels'],
  ['brief', 'Daily brief and Ask RocNews'],
  ['devices', 'Installable app for Android, iPhone, Windows and Mac'],
];

/**
 * The single paid plan (plus yearly when configured). `plans` comes from
 * availablePlans(); when it is empty, payments are not switched on yet and the
 * card says so instead of showing a button that cannot work.
 */
export default function PricingCard({ plans, signedIn, current = null, compact = false }) {
  const monthly = plans.find((p) => p.key === 'monthly');
  const yearly = plans.find((p) => p.key === 'yearly');
  return (
    <div className="card relative overflow-hidden p-6 sm:p-7">
      <div className="absolute inset-x-0 top-0 h-1 bg-green" aria-hidden />
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <div className="kicker">RocNews</div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-[44px] font-bold leading-none tracking-tight">$1</span>
            <span className="text-[15px] text-muted">/ month</span>
          </div>
          {yearly && <p className="mt-1 text-[13.5px] text-muted">or {yearly.price} a year (two months free)</p>}
        </div>
        <span className="rounded-full bg-green-soft px-3 py-1 text-[12px] font-semibold text-green">Cancel any time</span>
      </div>
      {!compact && (
        <ul className="mt-6 space-y-2.5">
          {INCLUDED.map(([icon, text]) => (
            <li key={text} className="flex items-start gap-2.5 text-[14.5px] text-ink-2">
              <Icon name={icon} size={18} className="mt-0.5 text-green" />
              {text}
            </li>
          ))}
        </ul>
      )}
      <div className="mt-6 space-y-2.5">
        {current === 'active' ? (
          <Link href="/account/billing" className="btn-secondary w-full">Manage subscription</Link>
        ) : !plans.length ? (
          <div className="rounded-xl border border-dashed border-line-2 p-3 text-[13.5px] text-muted">
            Subscriptions open soon. {signedIn ? 'You’ll be able to subscribe from this page.' : 'Create an account now and we’ll let you subscribe as soon as payments are switched on.'}
          </div>
        ) : (
          <>
            {monthly && <CheckoutButton plan="monthly" signedIn={signedIn} label={signedIn ? 'Subscribe for $1 a month' : 'Create account and subscribe'} primary />}
            {yearly && <CheckoutButton plan="yearly" signedIn={signedIn} label={`Pay yearly · ${yearly.price}`} />}
          </>
        )}
        <p className="text-center text-[12px] leading-relaxed text-muted">
          One device at a time. Payment and any applicable tax are handled by Dodo Payments, our merchant of record.
        </p>
      </div>
    </div>
  );
}
