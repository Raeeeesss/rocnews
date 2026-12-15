'use client';

import { useOptimistic, useState, useTransition } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { toggleFollow } from '@/app/actions/user';
import Icon from '@/components/ui/Icon';
import { recentChoice, rememberChoice } from './recent-choices';

export default function FollowButton({ entityId, initialFollowing = false, name }) {
  const [following, setFollowing] = useState(() => recentChoice(`follow:${entityId}`, initialFollowing));
  const [optimistic, setOptimistic] = useOptimistic(following);
  const [pending, start] = useTransition();
  const router = useRouter();
  const pathname = usePathname();
  return (
    <button
      type="button"
      disabled={pending}
      aria-pressed={optimistic}
      onClick={() =>
        start(async () => {
          setOptimistic(!following);
          const res = await toggleFollow(entityId);
          if (res?.needsAuth) return router.push(`/signin?next=${encodeURIComponent(pathname)}`);
          if (!res?.ok) return;
          setFollowing(res.following);
          rememberChoice(`follow:${entityId}`, res.following);
          // The Following page lists what you follow: bring it up to date there.
          if (pathname.startsWith('/following')) router.refresh();
        })
      }
      className="chip shrink-0"
      title={optimistic ? `Stop following ${name}` : `Get alerts when ${name} is in important news`}
    >
      <Icon name={optimistic ? 'check' : 'plus'} size={14} />
      {optimistic ? 'Following' : 'Follow'}
    </button>
  );
}
