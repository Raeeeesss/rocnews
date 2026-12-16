'use client';

import { useActionState, useState } from 'react';
import { cancelUpiAutopay } from '@/app/actions/billing';
import Icon from '@/components/ui/Icon';

/**
 * Stops AutoPay (monthly, India, Cashfree). Two taps, so nobody cancels by
 * accident: the first says what happens, the second does it.
 */
export default function CancelAutopayButton({ until = null }) {
  const [state, action, pending] = useActionState(cancelUpiAutopay, null);
  const [asking, setAsking] = useState(false);
  if (state?.ok) {
    return (
      <p role="status" className="text-[14.5px] font-semibold text-green">
        AutoPay cancelled. No more payments will be taken{until ? `; you can read until ${until}` : ''}.
      </p>
    );
  }
  if (!asking) {
    return (
      <button type="button" onClick={() => setAsking(true)} className="btn-secondary h-12 !px-5 !text-[15px]">
        Cancel AutoPay
      </button>
    );
  }
  return (
    <form action={action} className="w-full border-l-[3px] border-ink py-1 pl-3">
      <p className="text-[14.5px] leading-snug text-ink-2">
        Cancel AutoPay? No more payments will be taken{until ? `, and you can keep reading until ${until}` : ''}.
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className="btn-primary h-12 !px-5 !text-[15px]">
          {pending && <Icon name="refresh" size={16} className="icon-spin" />}
          {pending ? 'Cancelling…' : 'Yes, cancel AutoPay'}
        </button>
        <button type="button" disabled={pending} onClick={() => setAsking(false)} className="link text-[15px]">
          Keep it
        </button>
      </div>
      {state?.error && (
        <p role="alert" className="mt-2 text-[13.5px] text-red">
          {state.error}
        </p>
      )}
    </form>
  );
}
