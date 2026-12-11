'use client';

import { useOptimistic, useState, useTransition } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { toggleFollow } from '@/app/actions/user';

export default function FollowButton({ entityId, initialFollowing = false, name }) {
  const [following, setFollowing] = useState(initialFollowing);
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
          if (res?.ok) setFollowing(res.following);
        })
      }
      className={optimistic ? 'btn-secondary !border-green/40 !text-green' : 'btn-primary'}
      title={optimistic ? `Stop following ${name}` : `Get alerts when ${name} is in important news`}
    >
      {optimistic ? 'Following' : 'Follow'}
    </button>
  );
}
