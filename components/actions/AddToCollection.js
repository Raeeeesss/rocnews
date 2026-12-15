'use client';

import Link from '@/components/ui/Link';
import { useState, useTransition } from 'react';
import { addToCollection } from '@/app/actions/user';

export default function AddToCollection({ collections, itemType, itemId }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState(null);
  if (!collections.length) {
    return (
      <Link href="/collections" className="text-[12.5px] font-semibold text-green hover:underline">
        + New collection
      </Link>
    );
  }
  return (
    <div className="flex items-center gap-2">
      <label className="sr-only" htmlFor={`col-${itemId}`}>Add to collection</label>
      <select
        id={`col-${itemId}`}
        defaultValue=""
        disabled={pending}
        className="!py-1 text-[12.5px]"
        onChange={(e) => {
          const id = e.target.value;
          if (!id) return;
          start(async () => {
            const res = await addToCollection(id, itemType, itemId);
            setMsg(res?.ok ? 'Added' : res?.error || 'Failed');
            e.target.value = '';
          });
        }}
      >
        <option value="">Add to collection…</option>
        {collections.map((c) => (
          <option key={c.id} value={c.id}>{c.name}</option>
        ))}
      </select>
      {msg && <span className="text-[12px] text-muted" role="status">{msg}</span>}
    </div>
  );
}
