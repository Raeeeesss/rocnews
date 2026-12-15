import { redirect } from 'next/navigation';
import { getCurrentUser, safeNext } from '@/lib/auth';
import { paywallEnabled } from '@/lib/env';
import { SignUpForm } from '@/components/auth/AuthForms';
import AuthShell from '@/components/auth/AuthShell';
import FlowSteps, { JOIN_STEPS } from '@/components/flow/FlowSteps';

export const metadata = { title: 'Create account', robots: { index: false } };

export default async function SignUpPage({ searchParams }) {
  const sp = await searchParams;
  const next = safeNext(sp.next, '/');
  const paywall = paywallEnabled();
  if (await getCurrentUser()) redirect(paywall ? '/subscribe' : '/for-you');
  return (
    <AuthShell
      steps={<FlowSteps steps={paywall ? JOIN_STEPS : ['Account', 'Set up']} current={1} />}
      title="Create your account"
      subtitle={paywall ? 'Next you choose a plan: $1 a month, cancel any time.' : 'Just your email and a password.'}
    >
      <SignUpForm next={next} cta={paywall ? 'Continue' : 'Create account'} />
    </AuthShell>
  );
}
