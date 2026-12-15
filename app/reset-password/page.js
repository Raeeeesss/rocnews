import Link from '@/components/ui/Link';
import AuthShell from '@/components/auth/AuthShell';
import { ResetPasswordForm } from '@/components/auth/AuthForms';

export const metadata = { title: 'Choose a new password', robots: { index: false } };

const TOKEN_HASH = /^[A-Za-z0-9_-]{16,256}$/;

/**
 * Where the link in the password-reset email opens. Opening it uses nothing up:
 * the link counts only when the reader saves a new password here.
 */
export default async function ResetPasswordPage({ searchParams }) {
  const sp = await searchParams;
  const tokenHash = typeof sp?.token_hash === 'string' && TOKEN_HASH.test(sp.token_hash) ? sp.token_hash : null;
  return (
    <AuthShell title="Choose a new password" subtitle="At least 10 characters.">
      {tokenHash ? (
        <ResetPasswordForm tokenHash={tokenHash} />
      ) : (
        <div className="space-y-4">
          <p className="text-[14.5px] leading-relaxed">This page opens from the link in a RocNews password-reset email.</p>
          <Link href="/forgot-password" className="btn-primary inline-flex">Send me a reset email</Link>
        </div>
      )}
    </AuthShell>
  );
}
