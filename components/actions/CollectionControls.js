'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { deleteCollection, removeFromCollection } from '@/app/actions/user';

export function DeleteCollectionButton({ collectionId }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <button
      type="button"
      className="btn-danger"
      disabled={pending}
      onClick={() => {
        if (!window.confirm('Delete this collection? Bookmarks themselves are kept.')) return;
        start(async () => {
          const res = await deleteCollection(collectionId);
          if (res?.ok) router.push('/collections');
        });
      }}
    >
      {pending ? 'Deleting…' : 'Delete collection'}
    </button>
  );
}

export function CollectionItemRemove({ collectionId, itemType, itemId }) {
  const [pending, start] = useTransition();
  return (
    <button type="button" disabled={pending} className="btn-ghost text-[12.5px]" onClick={() => start(() => removeFromCollection(collectionId, itemType, itemId))}>
      {pending ? 'Removing…' : 'Remove'}
    </button>
  );
}
