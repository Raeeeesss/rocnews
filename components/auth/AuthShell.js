import { authProvider } from '@/lib/env';
import { Notice } from '@/components/ui/Primitives';

export default function AuthShell({ title, subtitle, error, reason, children }) {
  return (
    <div className="container-page flex justify-center py-10 sm:py-16">
      <div className="w-full max-w-md">
        <h1 className="text-[26px] font-extrabold tracking-tight">{title}</h1>
        {subtitle && <p className="mt-1 text-[14.5px] text-muted">{subtitle}</p>}
        {error === 'link' && (
          <div className="mt-4">
            <Notice tone="error">That link is invalid or has expired. Request a new one.</Notice>
          </div>
        )}
        {error === 'device_limit' && (
          <div className="mt-4">
            <Notice tone="error">This account has reached its limit of 5 new devices in 30 days. Keep using the device you signed in on most recently, or try again later.</Notice>
          </div>
        )}
        {reason === 'device' && (
          <div className="mt-4">
            <Notice>You were signed out here because your account was used on another device. A RocNews subscription works on one device at a time. Signing in again moves it to this device.</Notice>
          </div>
        )}
        <div className="card mt-6 p-5 sm:p-6">{children}</div>
        {authProvider() !== 'supabase' && (
          <p className="mt-4 text-center text-[12px] text-muted">Local authentication mode (development / self-hosted). Email verification and password-reset emails are not available.</p>
        )}
      </div>
    </div>
  );
}
