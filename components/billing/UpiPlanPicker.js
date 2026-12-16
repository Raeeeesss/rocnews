'use client';

import { useActionState, useEffect, useState } from 'react';
import Link from '@/components/ui/Link';
import { startUpiCheckout } from '@/app/actions/billing';
import { useInstalledApp } from '@/components/pwa/AppRefresh';
import Icon from '@/components/ui/Icon';
import { usePaymentWatch } from './usePaymentWatch';

const SDK = 'https://sdk.cashfree.com/js/v3/cashfree.js';

/** Cashfree's checkout script, loaded only when a reader in India goes to pay. */
function loadCashfree() {
  if (window.Cashfree) return Promise.resolve(window.Cashfree);
  return new Promise((resolve, reject) => {
    let script = document.querySelector(`script[src="${SDK}"]`);
    if (!script) {
      script = document.createElement('script');
      script.src = SDK;
      script.async = true;
      document.head.appendChild(script);
    }
    const timer = setTimeout(() => reject(new Error('Cashfree took too long to load')), 20000);
    script.addEventListener('load', () => {
      clearTimeout(timer);
      if (window.Cashfree) resolve(window.Cashfree);
      else reject(new Error('Cashfree did not load'));
    });
    script.addEventListener('error', () => {
      clearTimeout(timer);
      reject(new Error('Cashfree did not load'));
    });
  });
}

/**
 * The payment step for readers in India: ₹99 a month by UPI AutoPay or ₹999
 * a year in one UPI payment, through Cashfree. Like PlanPicker: one choice,
 * one button, and what is paid today written right above it.
 *
 * The server creates the subscription or payment and returns its session;
 * Cashfree's checkout then opens. Coming back, the payment step checks the
 * payment with Cashfree (`?cf=` in the return address) and moves on; in the
 * Home Screen app, usePaymentWatch does the same for the page left behind.
 * `doneHref`: "/subscribe?checkout=done…" ("&trial=1" is added for a monthly free trial).
 * @param {{ plans: {key:string,label:string,price:string,per:string,note:string}[], initial?: string, doneHref: string,
 *   trialDays?: number, trialEnds?: string|null, monthEnds?: string, yearEnds?: string, cardHref?: string|null,
 *   cardMonthly?: string|null }} props cardMonthly: the monthly card price, shown when UPI has no monthly plan
 */
export default function UpiPlanPicker({ plans, initial = 'monthly', doneHref, trialDays = 0, trialEnds = null, monthEnds = '', yearEnds = '', cardHref = null, cardMonthly = null }) {
  const [state, action, pending] = useActionState(startUpiCheckout, null);
  const [plan, setPlan] = useState(plans.some((p) => p.key === initial) ? initial : plans[0]?.key);
  const chosen = plans.find((p) => p.key === plan) || plans[0];
  const app = useInstalledApp();
  // Only the monthly AutoPay starts a free trial; a yearly payment is "Payment received".
  const trial = trialDays > 0 && chosen?.key === 'monthly';
  const { start, stop, back, failed: notPaid } = usePaymentWatch(trial ? `${doneHref}&trial=1` : doneHref);
  // The checkout whose Cashfree page could not be opened (its error is shown).
  const [failed, setFailed] = useState(null);

  useEffect(() => {
    const c = state?.checkout;
    if (!c) return undefined;
    let gone = false;
    start(`/api/billing/status?cf=${encodeURIComponent(c.id)}`);
    loadCashfree()
      .then(async (Cashfree) => {
        if (gone) return;
        const cashfree = Cashfree({ mode: c.mode });
        const result =
          c.kind === 'subscription'
            ? await cashfree.subscriptionsCheckout({ subsSessionId: c.sessionId, redirectTarget: '_self' })
            : await cashfree.checkout({ paymentSessionId: c.sessionId, redirectTarget: '_self' });
        if (result?.error) throw new Error(result.error.message || 'Checkout failed');
      })
      .catch(() => {
        if (gone) return;
        stop();
        setFailed(c.id);
      });
    return () => {
      gone = true;
    };
  }, [state, start, stop]);

  const opening = Boolean(state?.checkout) && failed !== state.checkout.id;
  const busy = pending || opening;
  const error = state?.error || (state?.checkout && failed === state.checkout.id ? 'Could not open the UPI payment page. Check your connection and try again.' : null);
  return (
    <form action={action}>
      <input type="hidden" name="app" value={app ? '1' : ''} />
      <fieldset>
        <legend className="mb-3 text-[15px] font-semibold text-ink">Choose how to pay</legend>
        <div className="grid gap-3">
          {plans.map((p) => (
            <label
              key={p.key}
              className={`flex cursor-pointer items-center gap-3.5 border-2 p-4 transition-colors ${p.key === plan ? 'border-ink bg-card' : 'border-line bg-card hover:border-line-2'}`}
            >
              <input
                type="radio"
                name="plan"
                value={p.key}
                checked={p.key === plan}
                onChange={() => setPlan(p.key)}
                className="h-5 w-5 shrink-0 accent-ink"
              />
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-baseline gap-x-2">
                  <span className="text-[17px] font-bold text-ink">{p.label}</span>
                  {p.key === 'yearly' && <span className="text-[12.5px] font-bold uppercase tracking-[0.05em] text-green">2 months free</span>}
                </span>
                <span className="mt-0.5 block text-[14px] leading-snug text-muted">{p.note}</span>
              </span>
              <span className="shrink-0 text-right">
                <span className="block font-serif text-[24px] font-bold leading-none text-ink">{p.price}</span>
                <span className="mt-1 block text-[13px] text-muted">a {p.per}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="mt-5 flex flex-col gap-1.5">
        <label htmlFor="upi-phone" className="text-[15px] font-semibold text-ink">
          Mobile number
        </label>
        <div className="flex items-stretch">
          <span className="flex items-center border border-r-0 border-line-2 bg-paper-2 px-3 text-[16px] text-ink-2">+91</span>
          <input
            id="upi-phone"
            name="phone"
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            required
            maxLength={14}
            placeholder="10-digit number"
            className="h-12 min-w-0 flex-1 !text-[16px]"
          />
        </div>
        <p className="text-[13px] leading-snug text-muted">Cashfree needs it for UPI payments. RocNews does not keep it.</p>
      </div>

      {chosen && (
        <dl className="mt-5 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1.5 border-t border-line pt-4 text-[15px]">
          <dt className="font-bold text-ink">Due today</dt>
          <dd className={`text-right font-bold ${trial ? 'text-green' : 'text-ink'}`}>{trial ? '₹0' : chosen.price}</dd>
          {chosen.key === 'monthly' ? (
            <>
              <dt className="text-ink-2">From {trial ? trialEnds || `day ${trialDays + 1}` : monthEnds}</dt>
              <dd className="text-right text-ink-2">
                {chosen.price} a {chosen.per}
              </dd>
              {trial && (
                <dd className="col-span-2 mt-1 text-[13px] leading-snug text-muted">
                  Setting up UPI AutoPay takes ₹1, which Cashfree gives back. Cancel before {trialEnds || 'the trial ends'} and you pay nothing.
                </dd>
              )}
            </>
          ) : (
            <>
              <dt className="text-ink-2">Read until</dt>
              <dd className="text-right text-ink-2">{yearEnds}</dd>
              <dd className="col-span-2 mt-1 text-[13px] leading-snug text-muted">
                {trialDays > 0 ? `A full year plus your ${trialDays} free days. ` : ''}Nothing is taken again; you choose whether to renew.
              </dd>
            </>
          )}
        </dl>
      )}

      <button type="submit" disabled={busy || !chosen} className="btn-primary mt-6 h-[52px] w-full !text-[16px]">
        <Icon name={busy ? 'refresh' : 'lock'} size={18} className={busy ? 'icon-spin' : ''} />
        {busy ? 'Opening UPI payment…' : trial ? `Start ${trialDays}-day free trial` : `Pay ${chosen?.price} with UPI`}
      </button>
      {notPaid ? (
        <div role="alert" className="mt-4 border-l-[3px] border-red py-1 pl-3 text-[14.5px] leading-snug text-ink-2">
          <p>
            <b>The UPI payment didn’t go through.</b> You can try again with the same or another UPI app.
          </p>
          <p className="mt-1.5">
            <button type="button" className="link font-semibold" onClick={() => window.location.reload()}>
              Try again
            </button>
          </p>
        </div>
      ) : back && (
        <div role="status" className="mt-4 border-l-[3px] border-ink py-1 pl-3 text-[14.5px] leading-snug text-ink-2">
          <p>
            <b>{trial ? 'Approved AutoPay?' : 'Paid?'}</b> This page moves on by itself as soon as Cashfree confirms it, usually within a few seconds.
          </p>
          <p className="mt-1.5">
            Closed the payment page without finishing?{' '}
            <button type="button" className="link font-semibold" onClick={() => window.location.reload()}>
              Start again
            </button>
          </p>
        </div>
      )}
      {error && (
        <p role="alert" className="mt-3 border-l-[3px] border-red py-1 pl-3 text-[14px] font-medium text-red">
          {error}
        </p>
      )}
      <p className="mt-4 flex items-start gap-2 text-[13.5px] leading-relaxed text-muted">
        <Icon name="shield" size={16} className="mt-0.5 shrink-0" />
        <span>
          {chosen?.key === 'monthly'
            ? 'Secure UPI payment by Cashfree Payments. Your UPI app asks you to approve AutoPay of ₹99 a month, and your bank tells you a day before each payment. Cancel any time from Account → Billing or in your UPI app.'
            : 'Secure UPI payment by Cashfree Payments. Pay with any UPI app. RocNews never sees your UPI PIN or bank details.'}
        </span>
      </p>
      {cardHref &&
        (cardMonthly && !plans.some((p) => p.key === 'monthly') ? (
          <p className="mt-4 border-t border-line pt-4 text-[14.5px] text-ink-2">
            Rather pay monthly?{' '}
            <Link href={cardHref} className="link font-semibold">
              Pay {cardMonthly} a month by card
            </Link>
          </p>
        ) : (
          <p className="mt-4 border-t border-line pt-4 text-[14.5px] text-ink-2">
            Outside India, or paying by card?{' '}
            <Link href={cardHref} className="link font-semibold">
              Pay in US dollars
            </Link>
          </p>
        ))}
    </form>
  );
}
