'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { forgotPasswordAction, signInAction, signUpAction } from '@/app/actions/auth';
import { FormMessage, SubmitButton } from '@/components/ui/Forms';

function Field({ id, label, ...rest }) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id}>{label}</label>
      <input id={id} name={id} {...rest} />
    </div>
  );
}

export function SignInForm({ next }) {
  const [state, action] = useActionState(signInAction, null);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="next" value={next || '/'} />
      <Field id="email" label="Email" type="email" autoComplete="email" required />
      <Field id="password" label="Password" type="password" autoComplete="current-password" required />
      <FormMessage state={state} />
      <SubmitButton className="btn-primary w-full" pendingLabel="Signing in…">Sign in</SubmitButton>
      <div className="flex justify-between text-[13px]">
        <Link href="/forgot-password" className="link">Forgot password?</Link>
        <Link href={`/signup${next && next !== '/' ? `?next=${encodeURIComponent(next)}` : ''}`} className="link">Create an account</Link>
      </div>
    </form>
  );
}

export function SignUpForm({ next }) {
  const [state, action] = useActionState(signUpAction, null);
  if (state?.ok && state.message) return <FormMessage state={state} />;
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="next" value={next || '/'} />
      <Field id="displayName" label="Name (optional)" autoComplete="name" maxLength={80} />
      <Field id="email" label="Email" type="email" autoComplete="email" required />
      <Field id="password" label="Password (10+ characters)" type="password" autoComplete="new-password" minLength={10} required />
      <FormMessage state={state} />
      <SubmitButton className="btn-primary w-full" pendingLabel="Creating account…">Create account</SubmitButton>
      <p className="text-[12.5px] text-muted">
        By creating an account you agree to the <Link href="/terms" className="link">terms</Link> and <Link href="/privacy" className="link">privacy policy</Link>. No ads, and we never sell your data.
      </p>
      <p className="text-[13px]">
        Already have an account? <Link href="/signin" className="link">Sign in</Link>
      </p>
    </form>
  );
}

export function ForgotPasswordForm() {
  const [state, action] = useActionState(forgotPasswordAction, null);
  return (
    <form action={action} className="space-y-4">
      <Field id="email" label="Email" type="email" autoComplete="email" required />
      <FormMessage state={state} />
      <SubmitButton className="btn-primary w-full" pendingLabel="Sending…">Send reset link</SubmitButton>
    </form>
  );
}
