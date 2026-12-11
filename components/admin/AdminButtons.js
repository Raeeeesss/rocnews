'use client';

import { useState, useTransition } from 'react';
import { acceptCandidate, dismissCandidate, fetchSourceNow, runJobNow, setStoryStatus } from '@/app/actions/admin';

function useAction() {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState(null);
  const run = (fn) =>
    start(async () => {
      setMsg(null);
      try {
        const res = await fn();
        if (res) setMsg(res.ok ? res.message || 'Done' : res.error || 'Failed');
      } catch (e) {
        // redirect() inside an action surfaces here as a navigation; ignore.
        if (!String(e?.digest || '').startsWith('NEXT_REDIRECT')) setMsg('Failed');
        else throw e;
      }
    });
  return { pending, msg, run };
}

export function FetchNowButton({ sourceId }) {
  const { pending, msg, run } = useAction();
  return (
    <div className="pt-2">
      <button type="button" className="btn-secondary !py-1 text-[12.5px]" disabled={pending} onClick={() => run(() => fetchSourceNow(sourceId))}>
        {pending ? 'Fetching…' : 'Fetch now'}
      </button>
      {msg && <span className="ml-2 text-[12.5px] text-muted" role="status">{msg}</span>}
    </div>
  );
}

export function RunJobButton({ job }) {
  const { pending, msg, run } = useAction();
  return (
    <span className="inline-flex items-center gap-2">
      <button type="button" className="btn-secondary !py-1 text-[12.5px]" disabled={pending} onClick={() => run(() => runJobNow(job))}>
        {pending ? 'Running…' : 'Run now'}
      </button>
      {msg && <span className="text-[12px] text-muted" role="status">{msg}</span>}
    </span>
  );
}

export function StoryStatusButtons({ storyId, status }) {
  const { pending, msg, run } = useAction();
  const btn = (to, label, cls = 'btn-secondary') =>
    status !== to && (
      <button key={to} type="button" disabled={pending} className={`${cls} !py-1 text-[12px]`} onClick={() => run(() => setStoryStatus(storyId, to))}>
        {label}
      </button>
    );
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      {btn('published', 'Publish', 'btn-primary')}
      {btn('hidden', 'Hide')}
      {btn('retracted', 'Retract', 'btn-danger')}
      {msg && <span className="text-[12px] text-muted" role="status">{msg}</span>}
    </span>
  );
}

export function CandidateButtons({ candidateId }) {
  const { pending, msg, run } = useAction();
  return (
    <span className="inline-flex items-center gap-1.5">
      <button type="button" disabled={pending} className="btn-primary !py-1 text-[12px]" onClick={() => run(() => acceptCandidate(candidateId))}>
        Create draft
      </button>
      <button type="button" disabled={pending} className="btn-secondary !py-1 text-[12px]" onClick={() => run(() => dismissCandidate(candidateId))}>
        Dismiss
      </button>
      {msg && <span className="text-[12px] text-muted">{msg}</span>}
    </span>
  );
}
