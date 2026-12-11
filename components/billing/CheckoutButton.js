'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { startCheckout } from '@/app/actions/billing';
import Icon from '@/components/ui/Icon';

export default function CheckoutButton({ plan, label, primary = false, signedIn }) {
  const [state, action, pending] = useActionState(startCheckout, null);
  if (!signedIn) {
    return (
      <Link href={`/signup?next=${encodeURIComponent(`/pricing?plan=${plan}`)}`} className={`${primary ? 'btn-primary' : 'btn-secondary'} w-full`}>
        {label}
      </Link>
    );
  }
  return (
    <form action={action}>
      <input type="hidden" name="plan" value={plan} />
      <button type="submit" disabled={pending} className={`${primary ? 'btn-primary' : 'btn-secondary'} w-full`}>
        {pending ? <Icon name="refresh" size={16} className="icon-spin" /> : <Icon name="lock" size={16} />}
        {pending ? 'Opening secure checkout…' : label}
      </button>
      {state?.error && <p role="alert" className="mt-2 text-[13px] text-red">{state.error}</p>}
    </form>
  );
}
