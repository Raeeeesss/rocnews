'use client';

import { useOptimistic, useState, useTransition } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { toggleBookmark } from '@/app/actions/user';
import Icon from '@/components/ui/Icon';

export default function BookmarkButton({ itemType, itemId, initialSaved = false, compact = false }) {
  const [saved, setSaved] = useState(initialSaved);
  const [optimistic, setOptimistic] = useOptimistic(saved);
  const [pending, start] = useTransition();
  const [error, setError] = useState(null);
  const router = useRouter();
  const pathname = usePathname();

  function onClick() {
    setError(null);
    start(async () => {
      setOptimistic(!saved);
      const res = await toggleBookmark(itemType, itemId);
      if (res?.needsAuth) {
        router.push(`/signin?next=${encodeURIComponent(pathname)}`);
        return;
      }
      if (!res?.ok) setError(res?.error || 'Could not save.');
      else setSaved(res.saved);
    });
  }

  const label = optimistic ? 'Saved' : 'Save';
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={pending}
      aria-pressed={optimistic}
      title={error || (optimistic ? 'Remove bookmark' : 'Bookmark')}
      aria-label={optimistic ? 'Remove bookmark' : 'Bookmark'}
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full text-[12.5px] font-semibold transition-colors ${
        compact ? 'h-8 w-8 justify-center' : 'h-8 px-3'
      } ${optimistic ? 'bg-green-soft text-green' : 'text-muted hover:bg-paper-2 hover:text-ink'} ${error ? 'ring-1 ring-red/40' : ''}`}
    >
      <Icon name="bookmark" size={16} filled={optimistic} />
      {!compact && label}
    </button>
  );
}
