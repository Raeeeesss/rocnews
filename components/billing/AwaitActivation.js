'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Icon from '@/components/ui/Icon';

/**
 * Shown after returning from checkout while the payment webhook has not
 * arrived yet: refreshes the page every few seconds for about a minute.
 */
export default function AwaitActivation() {
  const router = useRouter();
  const [tries, setTries] = useState(0);
  const done = tries >= 15;
  useEffect(() => {
    if (done) return undefined;
    const t = setTimeout(() => {
      router.refresh();
      setTries((n) => n + 1);
    }, 4000);
    return () => clearTimeout(t);
  }, [tries, done, router]);

  return (
    <div role="status" className="flex items-start gap-3 rounded-xl border border-blue/20 bg-blue-soft px-4 py-3 text-[14px] text-blue">
      <Icon name={done ? 'info' : 'refresh'} size={18} className={done ? 'mt-0.5' : 'icon-spin mt-0.5'} />
      <div>
        {done ? (
          <>
            We haven’t received confirmation from the payment provider yet. If you completed the payment, it will appear here shortly. Reload this page in a
            few minutes, or contact us if it still doesn’t show.
          </>
        ) : (
          <>Confirming your payment with Dodo Payments. This usually takes a few seconds…</>
        )}
      </div>
    </div>
  );
}
