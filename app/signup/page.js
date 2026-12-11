import { redirect } from 'next/navigation';
import { getCurrentUser, safeNext } from '@/lib/auth';
import { SignUpForm } from '@/components/auth/AuthForms';
import AuthShell from '@/components/auth/AuthShell';

export const metadata = { title: 'Create account', robots: { index: false } };

export default async function SignUpPage({ searchParams }) {
  const sp = await searchParams;
  if (await getCurrentUser()) redirect('/for-you');
  return (
    <AuthShell title="Create your free account" subtitle="Follow what matters, track deadlines and never miss an opportunity.">
      <SignUpForm next={safeNext(sp.next, '/')} />
    </AuthShell>
  );
}
