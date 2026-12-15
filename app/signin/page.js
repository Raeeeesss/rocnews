import { redirect } from 'next/navigation';
import { getCurrentUser, safeNext } from '@/lib/auth';
import { SignInForm } from '@/components/auth/AuthForms';
import AuthShell from '@/components/auth/AuthShell';

export const metadata = { title: 'Sign in', robots: { index: false } };

export default async function SignInPage({ searchParams }) {
  const sp = await searchParams;
  const next = safeNext(sp.next, '/');
  if (await getCurrentUser()) redirect(next);
  // Opened from the Home Screen app while signed out (see components/pwa/AppSignIn.js).
  const app = sp.app === '1';
  return (
    <AuthShell
      title={app ? 'Sign in to the app' : 'Sign in'}
      subtitle={app ? 'Use the email you subscribed with. Your news and alerts open right after.' : 'Welcome back to RocNews.'}
      error={sp.error}
      reason={sp.reason}
    >
      <SignInForm next={next} />
    </AuthShell>
  );
}
