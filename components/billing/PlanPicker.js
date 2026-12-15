'use client';

import { useActionState, useState } from 'react';
import { startCheckout } from '@/app/actions/billing';
import Icon from '@/components/ui/Icon';

/**
 * The payment step: pick monthly or yearly, then one button to the secure
 * checkout. One choice and one button, with the price on the button, so
 * nobody wonders what they are about to pay.
 * @param {{ plans: {key:string,label:string,price:string,per:string,note:string}[], initial?: string }} props
 */
export default function PlanPicker({ plans, initial = 'monthly' }) {
  const [state, action, pending] = useActionState(startCheckout, null);
  const [plan, setPlan] = useState(plans.some((p) => p.key === initial) ? initial : plans[0]?.key);
  const chosen = plans.find((p) => p.key === plan) || plans[0];

  return (
    <form action={action}>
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

      <button type="submit" disabled={pending || !chosen} className="btn-primary mt-6 h-[52px] w-full !text-[16px]">
        <Icon name={pending ? 'refresh' : 'lock'} size={18} className={pending ? 'icon-spin' : ''} />
        {pending ? 'Opening secure payment…' : `Continue to payment · ${chosen?.price}`}
      </button>
      {state?.error && (
        <p role="alert" className="mt-3 border-l-[3px] border-red py-1 pl-3 text-[14px] font-medium text-red">
          {state.error}
        </p>
      )}
      <p className="mt-4 flex items-start gap-2 text-[13.5px] leading-relaxed text-muted">
        <Icon name="shield" size={16} className="mt-0.5 shrink-0" />
        <span>
          Payment page by Dodo Payments, our merchant of record. RocNews never sees your card. Cancel any time from your account.
        </span>
      </p>
    </form>
  );
}
