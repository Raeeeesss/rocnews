'use client';

import { useOptimistic, useState, useTransition } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { toggleBookmark } from '@/app/actions/user';
import Icon from '@/components/ui/Icon';
import { recentChoice, rememberChoice } from './recent-choices';

export default function BookmarkButton({ itemType, itemId, initialSaved = false, compact = false }) {
  const [saved, setSaved] = useState(() => recentChoice(`bookmark:${itemType}:${itemId}`, initialSaved));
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
      if (!res?.ok) {
        setError(res?.error || 'Could not save.');
        return;
      }
      setSaved(res.saved);
      rememberChoice(`bookmark:${itemType}:${itemId}`, res.saved);
      // The Saved page lists bookmarks: bring the list up to date there.
      if (pathname.startsWith('/bookmarks')) router.refresh();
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
      className={`inline-flex shrink-0 items-center gap-1.5 text-[13px] font-semibold transition-colors ${
        compact ? 'h-8 w-8 justify-center' : 'h-8 px-1'
      } ${optimistic ? 'text-ink' : 'text-muted hover:text-ink'} ${error ? 'text-red' : ''}`}
    >
      <Icon name="bookmark" size={16} filled={optimistic} />
      {!compact && label}
    </button>
  );
}
