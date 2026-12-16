'use client';

import Link from '@/components/ui/Link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Icon from '@/components/ui/Icon';

const EVERY_MS = 3000;
const TRIES = 50; // about two and a half minutes

/**
 * Shown after returning from checkout while the confirmation (Dodo's webhook,
 * or Cashfree's answer to the check made on each refresh) has not arrived yet: checks again every few seconds, and the page moves on
 * by itself once the subscription is active. Nothing here can buy again.
 */
export default function AwaitActivation() {
  const router = useRouter();
  const [tries, setTries] = useState(0);
  const waiting = tries < TRIES;
  useEffect(() => {
    if (!waiting) return undefined;
    const t = setTimeout(() => {
      router.refresh();
      setTries((n) => n + 1);
    }, EVERY_MS);
    return () => clearTimeout(t);
  }, [tries, waiting, router]);

  if (waiting) {
    return (
      <div role="status" className="border-2 border-ink p-5">
        <div className="flex items-center gap-3">
          <Icon name="refresh" size={22} className="icon-spin shrink-0" />
          <p className="text-[18px] font-bold text-ink">Confirming your payment…</p>
        </div>
        <p className="mt-2 text-[15px] leading-relaxed text-ink-2">
          This usually takes a few seconds. Keep this page open; it moves on by itself.
        </p>
      </div>
    );
  }
  return (
    <div role="status" className="border-2 border-ink p-5">
      <p className="text-[18px] font-bold text-ink">Still waiting for the payment confirmation</p>
      <p className="mt-2 text-[15px] leading-relaxed text-ink-2">
        If you completed the payment, your subscription turns on as soon as the payment is confirmed, usually within a few minutes. You won’t be charged twice.
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
        <button type="button" onClick={() => setTries(0)} className="btn-primary h-12 !px-5 !text-[15px]">
          <Icon name="refresh" size={17} /> Check again
        </button>
        <Link href="/contact" className="link text-[15px]">
          Contact us
        </Link>
      </div>
    </div>
  );
}
