'use client';

import Link from 'next/link';
import { useActionState, useEffect, useState } from 'react';
import { forgotPasswordAction, resetPasswordWithCodeAction, signInAction, signUpAction } from '@/app/actions/auth';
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
  // The last email sent: a refused "send again" keeps the code form open.
  const [sent, setSent] = useState(null);
  if (state?.ok && state.email && state !== sent) setSent(state);
  if (sent) {
    return (
      <ResetPasswordForm
        email={sent.email}
        intro={
          <div className="mb-5 space-y-5">
            <FormMessage state={sent} />
            <p className="text-[14px] leading-relaxed text-muted">
              Keep this page open. When the email arrives, type its code here with your new password. Or open the link in the email, on any device.
            </p>
          </div>
        }
        footer={<SendAgain key={sent.sentAt} email={sent.email} action={action} refused={state?.ok ? null : state} />}
      />
    );
  }
  return (
    <form action={action} className="space-y-4">
      <Field id="email" label="Email" type="email" autoComplete="email" required />
      <FormMessage state={state} />
      <SubmitButton className="btn-primary w-full" pendingLabel="Sending…">Send me a code</SubmitButton>
    </form>
  );
}

/** "Send a new email", open again a minute after the last one (Supabase sends one a minute). */
function SendAgain({ email, action, refused }) {
  const [left, setLeft] = useState(60);
  useEffect(() => {
    const timer = setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(timer);
  }, []);
  return (
    <form action={action} className="mt-5 space-y-2 border-t border-line pt-4 text-[13.5px] leading-relaxed text-muted">
      <input type="hidden" name="email" value={email} />
      <p>No email yet? Wait a minute or two, and look in spam. A new email cancels the code in the earlier one.</p>
      {left > 0 ? (
        <p aria-live="polite">You can ask for a new email in {left} s.</p>
      ) : (
        <SubmitButton className="link" pendingLabel="Sending…">Send a new email</SubmitButton>
      )}
      <FormMessage state={refused} />
    </form>
  );
}

/**
 * New password with the code from the reset email (given `email`) or with the
 * link from it (given `tokenHash`). `intro` and `footer` go once the password is changed.
 */
export function ResetPasswordForm({ email, tokenHash, intro = null, footer = null }) {
  const [state, action] = useActionState(resetPasswordWithCodeAction, null);
  useEffect(() => {
    // The link's token must not stay in the address bar or the history.
    if (tokenHash) window.history.replaceState(null, '', window.location.pathname);
  }, [tokenHash]);
  if (state?.done) {
    return (
      <div className="space-y-4">
        <FormMessage state={state} />
        <Link href="/" className="btn-primary inline-flex">Go to RocNews</Link>
      </div>
    );
  }
  return (
    <>
      {intro}
      <form action={action} className="space-y-4">
        {tokenHash ? <input type="hidden" name="token_hash" value={tokenHash} /> : <input type="hidden" name="email" value={email} />}
        {!tokenHash && <Field id="code" label="Code from the email" inputMode="numeric" autoComplete="one-time-code" maxLength={12} required />}
        <Field id="password" label="New password (10+ characters)" type="password" autoComplete="new-password" minLength={10} required />
        <Field id="confirm" label="Repeat new password" type="password" autoComplete="new-password" minLength={10} required />
        <FormMessage state={state} />
        <SubmitButton className="btn-primary w-full" pendingLabel="Saving…">Save new password</SubmitButton>
        {tokenHash && state?.error && (
          <Link href="/forgot-password" className="link block text-[13.5px]">Send me a new email</Link>
        )}
      </form>
      {footer}
    </>
  );
}
