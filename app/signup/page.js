import { redirect } from 'next/navigation';
import { getCurrentUser, safeNext } from '@/lib/auth';
import { paywallEnabled } from '@/lib/env';
import { SignUpForm } from '@/components/auth/AuthForms';
import AuthShell from '@/components/auth/AuthShell';
import GoogleSignIn from '@/components/auth/GoogleSignIn';
import { googleLoginEnabled } from '@/lib/auth/google';
import FlowSteps, { JOIN_STEPS } from '@/components/flow/FlowSteps';
import { TRIAL_DAYS } from '@/lib/billing/trial';

export const metadata = { title: 'Create account', robots: { index: false } };

export default async function SignUpPage({ searchParams }) {
  const sp = await searchParams;
  const next = safeNext(sp.next, '/');
  const paywall = paywallEnabled();
  if (await getCurrentUser()) redirect(paywall ? '/subscribe' : '/for-you');
  const google = await googleLoginEnabled();
  return (
    <AuthShell
      steps={<FlowSteps steps={paywall ? JOIN_STEPS : ['Account', 'Set up']} current={1} />}
      title="Create your account"
      subtitle={paywall ? `Next: your ${TRIAL_DAYS}-day free trial. Then $1 a month, cancel any time.` : 'Just your email and a password.'}
    >
      {google && <GoogleSignIn next={next} />}
      <SignUpForm next={next} cta={paywall ? 'Continue' : 'Create account'} />
    </AuthShell>
  );
}
