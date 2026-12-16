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
 * The payment step for readers in India, in rupees through Cashfree, paid
 * ahead: ₹99 for a month or ₹999 for a year, one payment by any method
 * Cashfree offers (UPI, card, net banking, wallet). Nothing is taken by
 * itself; the reader pays again for more time. Like PlanPicker: one choice,
 * one button, and what is paid today written right above it.
 *
 * The server creates the payment and returns its session; Cashfree's
 * checkout then opens. Coming back, the payment step checks the payment with
 * Cashfree (`?cf=` in the return address) and moves on; in the Home Screen
 * app, usePaymentWatch does the same for the page left behind.
 * @param {{ plans: {key:string,label:string,price:string,per:string,note:string}[], initial?: string, doneHref: string,
 *   trialDays?: number, monthEnds?: string, yearEnds?: string, renew?: boolean, cardHref?: string|null }} props
 *   doneHref: "/subscribe?checkout=done…" (the payment's id is added);
 *   trialDays: extra days on a first subscription; monthEnds / yearEnds: read until, for each plan;
 *   renew: paying for more time while still reading; cardHref: back to paying in dollars (only outside India)
 */
export default function UpiPlanPicker({ plans, initial = 'monthly', doneHref, trialDays = 0, monthEnds = '', yearEnds = '', renew = false, cardHref = null }) {
  const [state, action, pending] = useActionState(startUpiCheckout, null);
  const [plan, setPlan] = useState(plans.some((p) => p.key === initial) ? initial : plans[0]?.key);
  const chosen = plans.find((p) => p.key === plan) || plans[0];
  const app = useInstalledApp();
  const { start, stop, back, failed: notPaid } = usePaymentWatch(doneHref);
  // The checkout whose Cashfree page could not be opened (its error is shown).
  const [failed, setFailed] = useState(null);

  useEffect(() => {
    const c = state?.checkout;
    if (!c) return undefined;
    let gone = false;
    start(`/api/billing/status?cf=${encodeURIComponent(c.id)}`, `${doneHref}&cf=${encodeURIComponent(c.id)}`);
    loadCashfree()
      .then(async (Cashfree) => {
        if (gone) return;
        const result = await Cashfree({ mode: c.mode }).checkout({ paymentSessionId: c.sessionId, redirectTarget: '_self' });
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
  }, [state, start, stop, doneHref]);

  const opening = Boolean(state?.checkout) && failed !== state.checkout.id;
  const busy = pending || opening;
  const error = state?.error || (state?.checkout && failed === state.checkout.id ? 'Could not open the payment page. Check your connection and try again.' : null);
  const until = chosen?.key === 'yearly' ? yearEnds : monthEnds;
  return (
    <form action={action}>
      <input type="hidden" name="app" value={app ? '1' : ''} />
      <fieldset>
        <legend className="mb-3 text-[15px] font-semibold text-ink">{renew ? 'How much time to add' : 'Choose your plan'}</legend>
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
                  <span className="text-[17px] font-bold text-ink">{p.key === 'yearly' ? 'One year' : 'One month'}</span>
                  {p.key === 'yearly' && <span className="text-[12.5px] font-bold uppercase tracking-[0.05em] text-green">2 months free</span>}
                </span>
                <span className="mt-0.5 block text-[14px] leading-snug text-muted">{p.note}</span>
              </span>
              <span className="shrink-0 text-right">
                <span className="block font-serif text-[24px] font-bold leading-none text-ink">{p.price}</span>
                <span className="mt-1 block text-[13px] text-muted">for a {p.per}</span>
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
        <p className="text-[13px] leading-snug text-muted">Cashfree needs it for the payment. RocNews does not keep it.</p>
      </div>

      {chosen && (
        <dl className="mt-5 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1.5 border-t border-line pt-4 text-[15px]">
          <dt className="font-bold text-ink">Due today</dt>
          <dd className="text-right font-bold text-ink">{chosen.price}</dd>
          <dt className="text-ink-2">Read until</dt>
          <dd className="text-right text-ink-2">{until}</dd>
          <dd className="col-span-2 mt-1 text-[13px] leading-snug text-muted">
            {renew
              ? `Added after the date you have already paid for. `
              : trialDays > 0
                ? `A full ${chosen.per} plus your ${trialDays} free days. `
                : ''}
            Nothing is taken by itself: pay again when you want more time.
          </dd>
        </dl>
      )}

      <button type="submit" disabled={busy || !chosen} className="btn-primary mt-6 h-[52px] w-full !text-[16px]">
        <Icon name={busy ? 'refresh' : 'lock'} size={18} className={busy ? 'icon-spin' : ''} />
        {busy ? 'Opening payment…' : `Pay ${chosen?.price}`}
      </button>
      {notPaid ? (
        <div role="alert" className="mt-4 border-l-[3px] border-red py-1 pl-3 text-[14.5px] leading-snug text-ink-2">
          <p>
            <b>The payment didn’t go through.</b> You can try again, the same way or another way.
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
            <b>Paid?</b> This page moves on by itself as soon as Cashfree confirms it, usually within a few seconds.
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
        <span>Secure payment by Cashfree Payments: UPI, card, net banking or wallet, as shown on their page. RocNews never sees your card, bank or UPI details.</span>
      </p>
      {cardHref && (
        <p className="mt-4 border-t border-line pt-4 text-[14.5px] text-ink-2">
          Outside India?{' '}
          <Link href={cardHref} className="link font-semibold">
            Pay in US dollars
          </Link>
        </p>
      )}
    </form>
  );
}
