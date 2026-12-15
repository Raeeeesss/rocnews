'use client';

import { useState, useTransition } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { setTracking } from '@/app/actions/user';

const OPTIONS = [
  ['untrack', 'Not tracking'],
  ['interested', 'Interested'],
  ['preparing', 'Preparing application'],
  ['applied', 'Applied'],
  ['accepted', 'Accepted'],
  ['rejected', 'Not selected'],
  ['withdrawn', 'Withdrawn'],
];

export default function TrackSelect({ opportunityId, initialStage = null }) {
  const [stage, setStage] = useState(initialStage || 'untrack');
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState(null);
  const router = useRouter();
  const pathname = usePathname();
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={`track-${opportunityId}`} className="text-xs font-semibold text-muted">
        Track this opportunity
      </label>
      <select
        id={`track-${opportunityId}`}
        value={stage}
        disabled={pending}
        onChange={(e) => {
          const next = e.target.value;
          const prev = stage;
          setStage(next);
          start(async () => {
            const fd = new FormData();
            fd.set('stage', next);
            const res = await setTracking(opportunityId, fd);
            if (res?.needsAuth) {
              setStage(prev);
              router.push(`/signin?next=${encodeURIComponent(pathname)}`);
              return;
            }
            if (!res?.ok) {
              setStage(prev);
              setMsg(res?.error || 'Could not update.');
            } else {
              setMsg(next === 'untrack' ? 'Removed from your tracker.' : 'Saved to your tracker. You’ll get deadline reminders.');
              // The tracker page groups by stage: bring it up to date there.
              if (pathname.startsWith('/opportunities/tracker')) router.refresh();
            }
          });
        }}
        className="min-w-52"
      >
        {OPTIONS.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
      {msg && <span className="text-xs text-muted" role="status">{msg}</span>}
    </div>
  );
}
