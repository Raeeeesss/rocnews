import Link from '@/components/ui/Link';
import Icon from '@/components/ui/Icon';
import CheckoutButton from './CheckoutButton';
import { TRIAL_DAYS } from '@/lib/billing/trial';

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
export default function PricingCard({ plans, upiPlans = [], signedIn, current = null, compact = false }) {
  const upi = upiPlans.map((p) => `${p.price} for a ${p.per}`).join(' or ');
  const monthly = plans.find((p) => p.key === 'monthly');
  const yearly = plans.find((p) => p.key === 'yearly');
  return (
    <div className="border border-ink bg-card p-6 sm:p-7">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <div className="kicker">RocNews</div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="font-serif text-[48px] font-bold leading-none">{(yearly || monthly)?.price || '$1'}</span>
            <span className="text-[15px] text-muted">/ {(yearly || monthly)?.per || 'month'}</span>
          </div>
          {yearly && monthly && <p className="mt-1 text-[13.5px] text-muted">or {monthly.price} a month. Yearly gives you two months free.</p>}
          {upi && <p className="mt-1 text-[13.5px] text-muted">In India: {upi}, paid ahead in rupees</p>}
        </div>
        <span className="text-right text-[12px] font-bold uppercase tracking-[0.06em] text-green">
          {TRIAL_DAYS} days free
          <br />
          No card needed
        </span>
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
        ) : signedIn && upi ? (
          // Rupees are open: the payment step picks rupees (India, Cashfree) or dollars (Dodo).
          <Link href="/subscribe" className="btn-primary h-12 w-full !text-[15px]">
            Choose how to pay <Icon name="arrow-right" size={16} />
          </Link>
        ) : !plans.length && !upi ? (
          <div className="border-l-[3px] border-ink py-1 pl-3 text-[13.5px] text-muted">
            Subscriptions open very soon. {signedIn ? 'You’ll be able to subscribe from this page.' : 'You can create your account now and subscribe from this page once they open.'}
          </div>
        ) : (
          <>
            {!signedIn && (
              <Link href="/signup" className="btn-primary h-12 w-full !text-[15px]">
                Try {TRIAL_DAYS} days free
              </Link>
            )}
            {signedIn && yearly && <CheckoutButton plan="yearly" signedIn label={`Yearly · ${yearly.price}`} primary />}
            {signedIn && monthly && <CheckoutButton plan="monthly" signedIn label={`Monthly · ${monthly.price}`} primary={!yearly} />}
          </>
        )}
        <p className="text-center text-[12px] leading-relaxed text-muted">
          One device at a time. Card payments and any applicable tax are handled by Dodo Payments, our merchant of record{upi ? '; payments in rupees in India by Cashfree Payments' : ''}.
        </p>
      </div>
    </div>
  );
}
