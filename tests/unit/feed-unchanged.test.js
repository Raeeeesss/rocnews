import { describe, expect, it, vi } from 'vitest';

const { body } = vi.hoisted(() => ({
  body: `<?xml version="1.0"?><rss version="2.0"><channel><title>T</title>
    <item><title>A new open model ships today</title><link>https://example.com/a</link><guid>a</guid>
    <pubDate>${new Date().toUTCString()}</pubDate></item></channel></rss>`,
}));
vi.mock('../../lib/ingestion/fetcher.js', async (importOriginal) => ({
  ...(await importOriginal()),
  politeFetch: vi.fn(async () => ({ status: 200, notModified: false, body, etag: null, lastModified: null, durationMs: 1 })),
}));
const { runAdapter, rememberFeed } = await import('../../lib/ingestion/adapters.js');

const source = (id) => ({ id, slug: `feed-${id}`, kind: 'rss', feed_url: 'https://example.com/feed', etag: null, last_modified: null });

describe('an unchanged feed is not parsed again', () => {
  it('parses until the items are stored, then skips the identical body', async () => {
    const first = await runAdapter(source('s1'));
    expect(first.items).toHaveLength(1);
    expect(first.bodyHash).toBeTruthy();
    expect(first.unchanged).toBeUndefined();

    // Not stored yet (say the run failed): the same body is parsed again.
    expect((await runAdapter(source('s1'))).items).toHaveLength(1);

    rememberFeed('s1', first.bodyHash);
    const again = await runAdapter(source('s1'));
    expect(again.items).toEqual([]);
    expect(again.unchanged).toBe(true);

    // Another source with the same body is its own feed.
    expect((await runAdapter(source('s2'))).items).toHaveLength(1);
  });
});
