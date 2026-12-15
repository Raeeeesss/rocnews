'use client';

import { useActionState, useEffect, useRef, useState } from 'react';
import { startCheckout } from '@/app/actions/billing';
import { useInstalledApp } from '@/components/pwa/AppRefresh';
import Icon from '@/components/ui/Icon';

const CHECK_MS = 4000;
/** Stop asking after this long (a payment page left open and forgotten). */
const GIVE_UP_MS = 20 * 60 * 1000;

/**
 * The payment step: pick monthly or yearly, then one button to the secure
 * checkout. One choice and one button, with the price on the button, so
 * nobody wonders what they are about to pay.
 *
 * Coming back from the payment page: in the Home Screen app, Dodo's page
 * opens in a browser window over this one, and this page is left as it was
 * ("Opening secure payment…"). So it asks /api/billing/status every few
 * seconds and when the reader comes back, and once Dodo has confirmed the
 * payment it opens `doneHref` ("Payment received") by itself. In a browser,
 * Back can bring this page back from the cache: it is loaded fresh instead.
 *
 * With a free trial (`trialDays`, first subscription only) the button starts
 * the trial and "Due today: $0" sits right above it: the card is asked for on
 * Dodo's page, so it has to be plain that nothing is charged today.
 * @param {{ plans: {key:string,label:string,price:string,per:string,note:string}[], initial?: string, doneHref?: string, trialDays?: number, trialEnds?: string|null }} props
 */
export default function PlanPicker({ plans, initial = 'monthly', doneHref = '/subscribe?checkout=done', trialDays = 0, trialEnds = null }) {
  const [state, action, pending] = useActionState(startCheckout, null);
  const [plan, setPlan] = useState(plans.some((p) => p.key === initial) ? initial : plans[0]?.key);
  const chosen = plans.find((p) => p.key === plan) || plans[0];
  const app = useInstalledApp();
  const started = useRef(0); // when the reader went to pay (0: not yet)
  const [back, setBack] = useState(false); // came back, payment not confirmed yet

  useEffect(() => {
    if (state?.error) started.current = 0;
  }, [state]);

  useEffect(() => {
    const check = async () => {
      if (!started.current || document.visibilityState !== 'visible') return;
      if (Date.now() - started.current > GIVE_UP_MS) return;
      try {
        const res = await fetch('/api/billing/status', { cache: 'no-store' });
        if (res.ok && (await res.json()).ok) {
          started.current = 0;
          window.location.replace(doneHref);
        }
      } catch {
        /* offline for a moment: asked again shortly */
      }
    };
    const returned = () => {
      if (!started.current || document.visibilityState !== 'visible') return;
      setBack(true);
      check();
    };
    const restored = (e) => {
      if (e.persisted) window.location.reload();
    };
    const timer = setInterval(check, CHECK_MS);
    document.addEventListener('visibilitychange', returned);
    window.addEventListener('focus', returned);
    window.addEventListener('pageshow', restored);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', returned);
      window.removeEventListener('focus', returned);
      window.removeEventListener('pageshow', restored);
    };
  }, [doneHref]);

  return (
    <form
      action={action}
      onSubmit={() => {
        started.current = Date.now();
      }}
    >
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
                <span className="mt-0.5 block text-[14px] leading-snug text-muted">{p.key === 'yearly' ? 'Billed once a year. Cancel any time.' : p.note}</span>
              </span>
              <span className="shrink-0 text-right">
                <span className="block font-serif text-[24px] font-bold leading-none text-ink">{p.price}</span>
                <span className="mt-1 block text-[13px] text-muted">a {p.per}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {trialDays > 0 && chosen && (
        <dl className="mt-5 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1.5 border-t border-line pt-4 text-[15px]">
          <dt className="font-bold text-ink">Due today</dt>
          <dd className="text-right font-bold text-green">$0</dd>
          <dt className="text-ink-2">From {trialEnds || `day ${trialDays + 1}`}</dt>
          <dd className="text-right text-ink-2">
            {chosen.price} a {chosen.per}
          </dd>
          <dd className="col-span-2 mt-1 text-[13px] leading-snug text-muted">
            Prices are in US dollars. The payment page shows the price in your currency, with any local tax (in India, GST), before you confirm.
          </dd>
        </dl>
      )}

      <button type="submit" disabled={pending || !chosen} className="btn-primary mt-6 h-[52px] w-full !text-[16px]">
        <Icon name={pending ? 'refresh' : 'lock'} size={18} className={pending ? 'icon-spin' : ''} />
        {pending ? 'Opening secure page…' : trialDays > 0 ? `Start ${trialDays}-day free trial` : `Continue to payment · ${chosen?.price}`}
      </button>
      {back && (
        <div role="status" className="mt-4 border-l-[3px] border-ink py-1 pl-3 text-[14.5px] leading-snug text-ink-2">
          <p>
            <b>{trialDays > 0 ? 'Started the trial?' : 'Paid?'}</b> This page moves on by itself as soon as Dodo confirms it, usually within a few seconds.
          </p>
          <p className="mt-1.5">
            Closed the payment page without finishing?{' '}
            <button type="button" className="link font-semibold" onClick={() => window.location.reload()}>
              Start again
            </button>
          </p>
        </div>
      )}
      {state?.error && (
        <p role="alert" className="mt-3 border-l-[3px] border-red py-1 pl-3 text-[14px] font-medium text-red">
          {state.error}
        </p>
      )}
      <p className="mt-4 flex items-start gap-2 text-[13.5px] leading-relaxed text-muted">
        <Icon name="shield" size={16} className="mt-0.5 shrink-0" />
        <span>
          {trialDays > 0
            ? `Dodo Payments, our merchant of record, asks for your card on its secure page so RocNews can carry on after the trial. Nothing is charged today; cancel before ${trialEnds || 'the trial ends'} and you pay nothing. RocNews never sees your card.`
            : 'Payment page by Dodo Payments, our merchant of record. RocNews never sees your card. Cancel any time from your account.'}
        </span>
      </p>
    </form>
  );
}
