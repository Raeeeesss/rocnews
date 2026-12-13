import { ForgotPasswordForm } from '@/components/auth/AuthForms';
import AuthShell from '@/components/auth/AuthShell';

export const metadata = { title: 'Reset password', robots: { index: false } };

export default function ForgotPasswordPage() {
  return (
    <AuthShell title="Reset your password" subtitle="We’ll email you a code to choose a new password.">
      <ForgotPasswordForm />
    </AuthShell>
  );
}
