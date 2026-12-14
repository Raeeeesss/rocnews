import { describe, expect, it, vi } from 'vitest';
import { refreshNews, revive, shared } from '../../lib/data/cache.js';

describe('shared news cache', () => {
  it('turns cached date text back into Dates and keeps everything else', () => {
    const at = new Date('2026-12-14T10:07:00.000Z');
    const out = revive({
      list: [{ id: 'a', first_published_at: at.toISOString(), headline: '2026-12-14 is a date in text', n: 3, tags: ['x'], none: null }],
      real: at,
    });
    expect(out.list[0].first_published_at).toBeInstanceOf(Date);
    expect(out.list[0].first_published_at.getTime()).toBe(at.getTime());
    expect(out.list[0].headline).toBe('2026-12-14 is a date in text');
    expect(out.list[0]).toMatchObject({ id: 'a', n: 3, tags: ['x'], none: null });
    expect(out.real).toBe(at);
  });

  it('asks the database directly outside a Next.js request (tests, scripts)', async () => {
    const fn = vi.fn(async (opts) => [{ id: 1, at: new Date('2026-12-14T00:00:00Z'), opts }]);
    const cached = shared(fn, 'test-direct');
    const rows = await cached({ limit: 3 });
    expect(fn).toHaveBeenCalledWith({ limit: 3 });
    expect(rows[0].at).toBeInstanceOf(Date);
    expect(rows[0].opts).toEqual({ limit: 3 });
  });

  it('refreshing outside a request does nothing and does not throw', () => {
    expect(() => refreshNews()).not.toThrow();
  });
});
