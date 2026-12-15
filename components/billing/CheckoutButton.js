'use client';

import Link from '@/components/ui/Link';
import { useActionState } from 'react';
import { startCheckout } from '@/app/actions/billing';
import Icon from '@/components/ui/Icon';

export default function CheckoutButton({ plan, label, primary = false, signedIn }) {
  const [state, action, pending] = useActionState(startCheckout, null);
  if (!signedIn) {
    return (
      <Link href={plan === 'monthly' ? '/signup' : `/signup?next=${encodeURIComponent(`/subscribe?plan=${plan}`)}`} className={`${primary ? 'btn-primary' : 'btn-secondary'} h-12 w-full !text-[15px]`}>
        {label}
      </Link>
    );
  }
  return (
    <form action={action}>
      <input type="hidden" name="plan" value={plan} />
      <button type="submit" disabled={pending} className={`${primary ? 'btn-primary' : 'btn-secondary'} h-12 w-full !text-[15px]`}>
        {pending ? <Icon name="refresh" size={16} className="icon-spin" /> : <Icon name="lock" size={16} />}
        {pending ? 'Opening secure checkout…' : label}
      </button>
      {state?.error && <p role="alert" className="mt-2 text-[13px] text-red">{state.error}</p>}
    </form>
  );
}
