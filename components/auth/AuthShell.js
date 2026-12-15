import { authProvider } from '@/lib/env';
import FlowPage from '@/components/flow/FlowPage';
import { Notice } from '@/components/ui/Primitives';

/** Sign-in, sign-up and password pages: one calm column, the form and nothing else. */
export default function AuthShell({ title, subtitle, error, reason, steps = null, children }) {
  return (
    <FlowPage steps={steps} title={title} subtitle={subtitle}>
      {(error === 'link' || error === 'google' || error === 'device_limit' || reason === 'device') && (
        <div className="mb-6">
          {error === 'link' && <Notice tone="error">That link is invalid or has expired. Request a new one.</Notice>}
          {error === 'google' && <Notice tone="error">Signing in with Google didn’t work. Please try again, or use your email and password.</Notice>}
          {error === 'device_limit' && (
            <Notice tone="error">
              This account has reached its limit of 5 new devices in 30 days. Keep using the device you signed in on most recently, or try again later.
            </Notice>
          )}
          {reason === 'device' && (
            <Notice>
              You were signed out here because your account was used on another device. A RocNews subscription works on one device at a time. Signing in
              again moves it to this device.
            </Notice>
          )}
        </div>
      )}
      {children}
      {authProvider() !== 'supabase' && (
        <p className="mt-6 text-[12px] text-muted">Local sign-in mode (development). Emails are not sent.</p>
      )}
    </FlowPage>
  );
}
