import { redirect } from 'next/navigation';
import { getCurrentUser, safeNext } from '@/lib/auth';
import { SignInForm } from '@/components/auth/AuthForms';
import AuthShell from '@/components/auth/AuthShell';

export const metadata = { title: 'Sign in', robots: { index: false } };

export default async function SignInPage({ searchParams }) {
  const sp = await searchParams;
  const next = safeNext(sp.next, '/');
  if (await getCurrentUser()) redirect(next);
  return (
    <AuthShell title="Sign in to RocNews" subtitle="Bookmarks, alerts, your opportunity tracker and a personalised feed." error={sp.error} reason={sp.reason}>
      <SignInForm next={next} />
    </AuthShell>
  );
}
