#!/usr/bin/env node
// Local development only: delete ingested content (stories, raw items, discoveries,
// candidates, briefs) so ingestion can be re-run from scratch after changing rules.
// Keeps sources, entities, opportunities, users and their data.
// Refuses to run against anything other than a localhost database.
import { loadEnv } from './load-env.mjs';

loadEnv();
const url = process.env.DATABASE_URL || '';
const host = (() => {
  try {
    return new URL(url).hostname;
  } catch {
    return '';
  }
})();
if (!['127.0.0.1', 'localhost', '::1'].includes(host) || !process.argv.includes('--yes')) {
  console.error('Refusing: reset-content only runs against a localhost DATABASE_URL and requires --yes.');
  process.exit(1);
}
const { getSql, closeDb } = await import('../lib/db/index.js');
const sql = getSql();
await sql`truncate public.story_entities, public.story_sources, public.story_versions, public.opportunity_candidates,
  public.raw_items, public.stories, public.discoveries, public.daily_briefs restart identity cascade`;
await sql`delete from public.bookmarks where item_type in ('story', 'discovery')`;
await sql`delete from public.collection_items where item_type in ('story', 'discovery')`;
await sql`update public.sources set etag = null, last_modified = null, next_fetch_at = now(), consecutive_failures = 0`;
console.log('[reset-content] ingested content cleared; sources will be fetched on the next ingest.');
await closeDb();
