import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { getSession, safeNext } from '@/lib/auth';
import { DEVICE_SWITCH_LIMIT, DEVICE_WINDOW_DAYS, deviceLabel, deviceSummary } from '@/lib/auth/devices';
import { claimDeviceAction, signOutAction } from '@/app/actions/auth';
import { formatDate, timeAgo } from '@/lib/format';
import { ActionForm, SubmitButton } from '@/components/ui/Forms';

export const metadata = { title: 'Use RocNews on this device', robots: { index: false } };

export default async function DevicePage({ searchParams }) {
  const sp = await searchParams;
  const next = safeNext(String(sp?.next || '/'));
  const session = await getSession();
  if (!session.user) redirect(`/signin?next=${encodeURIComponent(next)}`);
  if (session.device === 'ok' || session.device === 'exempt') redirect(next);

  const [summary, ua] = await Promise.all([deviceSummary(session.user.id), headers().then((h) => h.get('user-agent') || '')]);
  const here = deviceLabel(ua);
  const blocked = summary.left <= 0 && summary.nextAt;

  return (
    <div className="container-read py-10 sm:py-16">
      <div className="mx-auto max-w-lg border-t-[3px] border-ink pt-5">
        <div className="kicker">One device</div>
        <h1 className="headline mt-2 text-[30px] leading-tight">Use RocNews on this device?</h1>
        <p className="mt-2 text-[15px] leading-relaxed text-muted">
          A RocNews subscription works on one device at a time.
          {summary.active ? (
            <>
              {' '}
              Your account is active on <strong className="text-ink">{summary.active.label}</strong>
              {summary.active.last_seen_at ? `, last used ${timeAgo(summary.active.last_seen_at)}` : ''}. Continuing here signs that device out.
            </>
          ) : (
            ' Continue to make this your RocNews device.'
          )}
        </p>

        <dl className="mt-5 grid grid-cols-2 border-y border-line text-[13.5px]">
          <div className="py-3 pr-3">
            <dt className="text-muted">This device</dt>
            <dd className="mt-0.5 font-semibold">{here}</dd>
          </div>
          <div className="border-l border-line py-3 pl-4">
            <dt className="text-muted">Switches left</dt>
            <dd className="mono mt-0.5 font-semibold">
              {summary.left} of {DEVICE_SWITCH_LIMIT}
            </dd>
          </div>
        </dl>
        <p className="mt-2 text-[12.5px] text-faint">You can move to a new device {DEVICE_SWITCH_LIMIT} times in any {DEVICE_WINDOW_DAYS} days.</p>

        <div className="mt-6 space-y-3">
          {blocked ? (
            <p role="alert" className="border-l-[3px] border-amber py-1 pl-3.5 text-[14px] text-ink-2">
              You’ve used all {DEVICE_SWITCH_LIMIT} device switches for now. You can add this device from {formatDate(summary.nextAt)}. Until then, keep using{' '}
              {summary.active ? summary.active.label : 'your current device'}.
            </p>
          ) : (
            <ActionForm action={claimDeviceAction} className="space-y-3">
              <input type="hidden" name="next" value={next} />
              <SubmitButton className="btn-primary w-full" pendingLabel="Switching…">
                Continue on this device
              </SubmitButton>
            </ActionForm>
          )}
          <form action={signOutAction}>
            <button type="submit" className="btn-ghost w-full">
              Not now, sign out
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
