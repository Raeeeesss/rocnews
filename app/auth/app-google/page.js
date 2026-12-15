import FlowPage from '@/components/flow/FlowPage';
import AppGoogleFinish from '@/components/auth/AppGoogleFinish';

export const metadata = { title: 'Google sign-in', robots: { index: false } };

/**
 * Where Google sends the reader back after "Continue with Google" in the iPhone
 * Home Screen app. Usually this opens in the separate window over the app, which
 * cannot sign the app in: it says to go back, and the app signs itself in
 * (lib/auth/app-google.js). If it opened in the app itself, it signs in here.
 */
export default async function AppGooglePage({ searchParams }) {
  const sp = await searchParams;
  const cancelled = Boolean(sp?.error || sp?.error_code);
  return (
    <FlowPage title={cancelled ? 'Google sign-in did not finish' : 'Signed in with Google'}>
      <AppGoogleFinish cancelled={cancelled} />
    </FlowPage>
  );
}
