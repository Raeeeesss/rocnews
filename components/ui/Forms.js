'use client';

import { useActionState } from 'react';
import { useFormStatus } from 'react-dom';

export function SubmitButton({ children, pendingLabel = 'Saving…', className = 'btn-primary', ...rest }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={className} {...rest}>
      {pending ? pendingLabel : children}
    </button>
  );
}

export function FormMessage({ state }) {
  if (!state) return null;
  if (state.error) return <p role="alert" className="border-l-[3px] border-red py-1 pl-3 text-[14px] font-medium text-red">{state.error}</p>;
  if (state.message) return <p role="status" className="border-l-[3px] border-green py-1 pl-3 text-[14px] font-medium text-green">{state.message}</p>;
  return null;
}

/**
 * A form bound to a server action with useActionState; shows the returned
 * { ok, error, message } inline. `action` may be pre-bound with arguments.
 */
export function ActionForm({ action, children, className = 'space-y-4', resetOnSuccess = false }) {
  const [state, formAction] = useActionState(async (prev, fd) => {
    const res = await action(prev, fd);
    return res ?? null;
  }, null);
  return (
    <form action={formAction} className={className} key={resetOnSuccess && state?.ok ? state.message : undefined}>
      {children}
      <FormMessage state={state} />
    </form>
  );
}
