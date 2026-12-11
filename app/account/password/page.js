import { requireUser } from '@/lib/auth';
import { changePasswordAction } from '@/app/actions/auth';
import AuthShell from '@/components/auth/AuthShell';
import { ActionForm, SubmitButton } from '@/components/ui/Forms';

export const metadata = { title: 'Choose a new password', robots: { index: false } };

/** Landing page for the Supabase password-reset link (the link signs the user in first). */
export default async function NewPasswordPage() {
  await requireUser('/account/password');
  return (
    <AuthShell title="Choose a new password" subtitle="At least 10 characters.">
      <ActionForm action={changePasswordAction}>
        <div className="flex flex-col gap-1">
          <label htmlFor="password">New password</label>
          <input id="password" name="password" type="password" autoComplete="new-password" minLength={10} required />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="confirm">Repeat new password</label>
          <input id="confirm" name="confirm" type="password" autoComplete="new-password" minLength={10} required />
        </div>
        <SubmitButton className="btn-primary w-full">Update password</SubmitButton>
      </ActionForm>
    </AuthShell>
  );
}
