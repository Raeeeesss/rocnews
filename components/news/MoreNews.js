'use client';

import { useState } from 'react';
import StoryCard from './StoryCard';

/**
 * "Show more news" under All news on the front page: the next stories, newest
 * first, added in place (no separate page). A story already somewhere on the
 * page is skipped, so nothing shows twice.
 */
export default function MoreNews({ before, topics = null, initialMore = true }) {
  const [items, setItems] = useState([]);
  const [cursor, setCursor] = useState(before);
  const [more, setMore] = useState(initialMore);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  if (!cursor) return null;

  async function load() {
    setBusy(true);
    setError(false);
    try {
      const q = `before=${encodeURIComponent(cursor)}${topics?.length ? `&c=${encodeURIComponent(topics.join(','))}` : ''}`;
      const res = await fetch(`/api/stories?${q}`, { cache: 'no-store' });
      if (!res.ok) throw new Error(String(res.status));
      const r = await res.json();
      const onPage = (s) => document.querySelector(`a[href="/story/${CSS.escape(s.slug)}"]`);
      const fresh = (r.stories || []).filter((s) => !onPage(s));
      setItems((prev) => [...prev, ...fresh]);
      const last = r.stories?.at(-1);
      if (last) setCursor(new Date(last.first_published_at).toISOString());
      setMore(Boolean(r.more && last));
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {items.length > 0 && (
        <div className="xl:grid xl:grid-cols-2 xl:gap-x-10">
          {items.map((s) => (
            <StoryCard key={s.id} story={s} variant="row" saved={Boolean(s.saved)} />
          ))}
        </div>
      )}
      {more ? (
        <div className="mt-4 flex flex-col items-center gap-2">
          <button type="button" onClick={load} disabled={busy} className="btn-secondary h-11 w-full max-w-sm text-[15px]">
            {busy ? 'Loading…' : 'Show more news'}
          </button>
          {error && <p className="text-[13px] text-red">Could not load more. Check your connection and try again.</p>}
        </div>
      ) : (
        items.length > 0 && <p className="mt-4 text-center text-[13px] text-muted">That is all the news from the last 7 days.</p>
      )}
    </>
  );
}
