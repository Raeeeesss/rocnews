'use client';

import { useActionState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { deleteAccount } from '@/app/actions/user';
import { FormMessage, SubmitButton } from '@/components/ui/Forms';

export default function DeleteAccountForm() {
  const [state, action] = useActionState(deleteAccount, null);
  const router = useRouter();
  useEffect(() => {
    if (state?.deleted) {
      router.replace('/');
      router.refresh();
    }
  }, [state, router]);
  return (
    <form action={action} className="card space-y-3 border-red/20 p-4">
      <div className="text-[15px] font-bold text-red">Delete account</div>
      <div className="flex flex-col gap-1">
        <label htmlFor="confirm-delete">Type DELETE to confirm</label>
        <input id="confirm-delete" name="confirm" autoComplete="off" />
      </div>
      <SubmitButton className="btn-danger" pendingLabel="Deleting…">Permanently delete my account</SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}
