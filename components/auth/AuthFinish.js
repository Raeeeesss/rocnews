'use client';

import Link from '@/components/ui/Link';
import { useEffect, useState } from 'react';

const safeNext = (next) => (typeof next === 'string' && next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/\\') ? next : '/');

/** What a Supabase email link brought, from after "#" and from the query. */
function readLink() {
  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  const query = new URLSearchParams(window.location.search);
  const get = (k) => hash.get(k) || query.get(k);
  return {
    accessToken: hash.get('access_token'),
    refreshToken: hash.get('refresh_token'),
    type: get('type'),
    error: get('error_code') || get('error'),
    next: safeNext(query.get('next')),
  };
}

/**
 * Finishes a Supabase email link that brings the session after "#" (for
 * example the password-reset email): signs the reader in on this browser and
 * opens the page the link is for. An expired or already used link says so,
 * with a way to get a new one.
 */
/** Sign in with the link; returns where to go, or what to tell the reader. */
async function finishLink() {
  const link = readLink();
  // The tokens must not stay in the address bar or the history.
  window.history.replaceState(null, '', window.location.pathname);
  const recovery = link.type === 'recovery';
  if (link.error) return { status: 'expired', recovery: true };
  if (!link.accessToken || !link.refreshToken) return { status: 'expired', recovery };
  try {
    const res = await fetch('/auth/session', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ access_token: link.accessToken, refresh_token: link.refreshToken }),
    });
    const data = await res.json().catch(() => ({}));
    if (data.ok) return { go: recovery ? '/account/password' : link.next };
    return { status: data.error === 'device_limit' ? 'device_limit' : 'expired', recovery };
  } catch {
    return { status: 'failed', recovery };
  }
}

// One sign-in per page load, even when React runs the effect twice (development).
let pending = null;
const finishOnce = () => (pending ||= finishLink());

export default function AuthFinish() {
  const [state, setState] = useState({ status: 'working' });

  useEffect(() => {
    let alive = true;
    finishOnce().then((result) => {
      if (!alive) return;
      if (result.go) window.location.replace(result.go);
      else setState(result);
    });
    return () => {
      alive = false;
    };
  }, []);

  if (state.status === 'working') {
    return <p className="text-[14.5px] text-muted" role="status">Opening your link…</p>;
  }
  if (state.status === 'device_limit') {
    return (
      <p className="text-[14.5px] leading-relaxed" role="alert">
        This account has reached its limit of 5 new devices in 30 days. Use the device you signed in on most recently, or try again later.
      </p>
    );
  }
  return (
    <div className="space-y-4">
      <p className="text-[14.5px] leading-relaxed" role="alert">
        {state.status === 'failed'
          ? 'We could not open this link just now. Check your connection and try again.'
          : 'This link has expired or was already used. Each link works once, and only the newest one you asked for works.'}
      </p>
      <Link href={state.recovery === false ? '/signin' : '/forgot-password'} className="btn-primary inline-flex">
        {state.recovery === false ? 'Sign in' : 'Send me a new link'}
      </Link>
    </div>
  );
}
