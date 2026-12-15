'use client';

import Link from '@/components/ui/Link';
import { useActionState, useEffect, useState } from 'react';
import { forgotPasswordAction, resetPasswordWithCodeAction, signInAction, signUpAction } from '@/app/actions/auth';
import { FormMessage, SubmitButton } from '@/components/ui/Forms';

// Big enough to tap with a thumb (48 px), 16 px text so phones don't zoom in.
const INPUT = 'h-12 w-full !text-[16px]';
const PRIMARY = 'btn-primary h-12 w-full !text-[16px]';

/** Label above the box, an optional hint under the label, as checkout studies recommend. */
function Field({ id, label, hint = null, extra = null, ...rest }) {
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="!text-[15px] !font-semibold !text-ink">
          {label}
        </label>
        {extra}
      </div>
      <input id={id} name={id} className={INPUT} aria-describedby={hint ? `${id}-hint` : undefined} {...rest} />
      {hint && (
        <p id={`${id}-hint`} className="mt-1.5 text-[13.5px] text-muted">
          {hint}
        </p>
      )}
    </div>
  );
}

/** Password box with Show / Hide, so a typo can be seen instead of typing it twice. */
function PasswordField({ id = 'password', label, hint = null, extra = null, value, onChange, ...rest }) {
  const [shown, setShown] = useState(false);
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="!text-[15px] !font-semibold !text-ink">
          {label}
        </label>
        {extra}
      </div>
      <div className="relative">
        <input
          id={id}
          name={id}
          type={shown ? 'text' : 'password'}
          className={`${INPUT} !pr-[72px]`}
          aria-describedby={hint ? `${id}-hint` : undefined}
          value={value}
          onChange={onChange}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          {...rest}
        />
        <button
          type="button"
          onClick={() => setShown((s) => !s)}
          aria-pressed={shown}
          aria-label={shown ? 'Hide password' : 'Show password'}
          className="absolute inset-y-0 right-0 w-[64px] text-[14px] font-semibold text-ink-2 hover:text-ink"
        >
          {shown ? 'Hide' : 'Show'}
        </button>
      </div>
      {hint && (
        <p id={`${id}-hint`} className="mt-1.5 text-[13.5px] text-muted">
          {hint}
        </p>
      )}
    </div>
  );
}

/** Keeps what was typed when the server says no (a form action clears uncontrolled boxes). */
function useTyped(initial = '') {
  const [value, setValue] = useState(initial);
  return { value, onChange: (e) => setValue(e.target.value) };
}

const withNext = (path, next) => (next && next !== '/' ? `${path}?next=${encodeURIComponent(next)}` : path);

export function SignInForm({ next }) {
  const [state, action] = useActionState(signInAction, null);
  const email = useTyped();
  const password = useTyped();
  return (
    <div>
      <form action={action} className="space-y-5">
        <input type="hidden" name="next" value={next || '/'} />
        <Field id="email" label="Email" type="email" autoComplete="email" inputMode="email" autoCapitalize="none" required {...email} />
        <PasswordField
          label="Password"
          autoComplete="current-password"
          required
          extra={
            <Link href="/forgot-password" className="link text-[14px]">
              Forgot password?
            </Link>
          }
          {...password}
        />
        <FormMessage state={state} />
        <SubmitButton className={PRIMARY} pendingLabel="Signing in…">
          Sign in
        </SubmitButton>
      </form>
      <div className="mt-8 border-t border-line pt-6">
        <p className="text-[15px] font-semibold text-ink">New to RocNews?</p>
        <Link href={withNext('/signup', next)} className="btn-secondary mt-3 h-12 w-full !text-[16px]">
          Create an account
        </Link>
      </div>
    </div>
  );
}

export function SignUpForm({ next, cta = 'Create account' }) {
  const [state, action] = useActionState(signUpAction, null);
  const email = useTyped();
  const password = useTyped();
  if (state?.ok && state.message) return <FormMessage state={state} />;
  return (
    <div>
      <form action={action} className="space-y-5">
        <input type="hidden" name="next" value={next || '/'} />
        <Field id="email" label="Email" type="email" autoComplete="email" inputMode="email" autoCapitalize="none" required {...email} />
        <PasswordField label="Password" hint="At least 10 characters." autoComplete="new-password" minLength={10} required {...password} />
        <FormMessage state={state} />
        <SubmitButton className={PRIMARY} pendingLabel="Creating your account…">
          {cta}
        </SubmitButton>
        <p className="text-[13.5px] leading-relaxed text-muted">
          By continuing you agree to the{' '}
          <Link href="/terms" className="link">
            terms
          </Link>{' '}
          and{' '}
          <Link href="/privacy" className="link">
            privacy policy
          </Link>
          . No ads, and we never sell your data.
        </p>
      </form>
      <p className="mt-8 border-t border-line pt-6 text-[15px] text-ink-2">
        Already have an account?{' '}
        <Link href={withNext('/signin', next)} className="link font-semibold">
          Sign in
        </Link>
      </p>
    </div>
  );
}

export function ForgotPasswordForm() {
  const [state, action] = useActionState(forgotPasswordAction, null);
  // The last email sent: a refused "send again" keeps the code form open.
  const [sent, setSent] = useState(null);
  const email = useTyped();
  if (state?.ok && state.email && state !== sent) setSent(state);
  if (sent) {
    return (
      <ResetPasswordForm
        email={sent.email}
        intro={
          <div className="mb-6 space-y-4">
            <FormMessage state={sent} />
            <p className="text-[15px] leading-relaxed text-ink-2">
              Keep this page open. When the email arrives, type its code here with your new password. Or open the link in the email, on any device.
            </p>
          </div>
        }
        footer={<SendAgain key={sent.sentAt} email={sent.email} action={action} refused={state?.ok ? null : state} />}
      />
    );
  }
  return (
    <form action={action} className="space-y-5">
      <Field id="email" label="Email" type="email" autoComplete="email" inputMode="email" autoCapitalize="none" required {...email} />
      <FormMessage state={state} />
      <SubmitButton className={PRIMARY} pendingLabel="Sending…">
        Send me a code
      </SubmitButton>
      <p className="text-[15px] text-ink-2">
        Remembered it?{' '}
        <Link href="/signin" className="link font-semibold">
          Sign in
        </Link>
      </p>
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
    <form action={action} className="mt-6 space-y-2 border-t border-line pt-5 text-[14px] leading-relaxed text-muted">
      <input type="hidden" name="email" value={email} />
      <p>No email yet? Wait a minute or two, and look in spam. A new email cancels the code in the earlier one.</p>
      {left > 0 ? (
        <p aria-live="polite">You can ask for a new email in {left} s.</p>
      ) : (
        <SubmitButton className="link !text-[15px]" pendingLabel="Sending…">
          Send a new email
        </SubmitButton>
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
  const code = useTyped();
  const password = useTyped();
  const confirm = useTyped();
  useEffect(() => {
    // The link's token must not stay in the address bar or the history.
    if (tokenHash) window.history.replaceState(null, '', window.location.pathname);
  }, [tokenHash]);
  if (state?.done) {
    return (
      <div className="space-y-5">
        <FormMessage state={state} />
        <Link href="/" className={PRIMARY}>
          Go to RocNews
        </Link>
      </div>
    );
  }
  return (
    <>
      {intro}
      <form action={action} className="space-y-5">
        {tokenHash ? <input type="hidden" name="token_hash" value={tokenHash} /> : <input type="hidden" name="email" value={email} />}
        {!tokenHash && <Field id="code" label="Code from the email" inputMode="numeric" autoComplete="one-time-code" maxLength={12} required {...code} />}
        <PasswordField label="New password" hint="At least 10 characters." autoComplete="new-password" minLength={10} required {...password} />
        <PasswordField id="confirm" label="Repeat new password" autoComplete="new-password" minLength={10} required {...confirm} />
        <FormMessage state={state} />
        <SubmitButton className={PRIMARY} pendingLabel="Saving…">
          Save new password
        </SubmitButton>
        {tokenHash && state?.error && (
          <Link href="/forgot-password" className="link block text-[14px]">
            Send me a new email
          </Link>
        )}
      </form>
      {footer}
    </>
  );
}
