'use client';

import { useActionState } from 'react';
import { openBillingPortal } from '@/app/actions/billing';
import Icon from '@/components/ui/Icon';

/** Opens Dodo's customer portal (payment method, invoices, cancellation). */
export default function PortalButton({ label = 'Manage subscription', primary = false }) {
  const [state, action, pending] = useActionState(openBillingPortal, null);
  return (
    <form action={action}>
      <button type="submit" disabled={pending} className={`${primary ? 'btn-primary' : 'btn-secondary'} h-12 !px-5 !text-[15px]`}>
        <Icon name={pending ? 'refresh' : 'card'} size={16} className={pending ? 'icon-spin' : ''} />
        {pending ? 'Opening…' : label}
      </button>
      {state?.error && <p role="alert" className="mt-2 text-[13px] text-red">{state.error}</p>}
    </form>
  );
}
