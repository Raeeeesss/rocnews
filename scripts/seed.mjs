#!/usr/bin/env node
/**
 * Idempotent seed: categories, sources, entities and verified opportunities.
 * Safe to re-run; existing rows are updated by slug and opportunity history
 * is only created once.
 *
 *   npm run db:seed
 */
import postgres from 'postgres';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { loadEnv } from './load-env.mjs';
import { ENTITIES } from '../db/seed/taxonomy.js';
import { SOURCES } from '../db/seed/sources.js';
import { upsertRegistry } from '../lib/sources/registry-sync.js';
import { OPPORTUNITIES } from '../db/seed/opportunities.js';
import { insertOpportunity, opportunityRow } from '../lib/opportunities/seed-sync.js';

loadEnv();

export async function seed(url, { log = console.log } = {}) {
  // Transaction poolers (Supabase port 6543) don't support prepared statements.
  const pooled = url === process.env.DATABASE_URL && process.env.DATABASE_POOLER === 'true';
  // Behind a transaction pooler: no prepared statements and no pipelining (see lib/db connectionOptions).
  const sql = postgres(url, { max: 1, prepare: !pooled, ...(pooled ? { max_pipeline: 1 } : {}), onnotice: () => {} });
  try {
    await sql.begin(async (tx) => {
      // Categories and sources (shared with the admin "Add built-in sources" button, which never deletes)
      const reg = await upsertRegistry(tx);
      log(`[seed] ${reg.categories} categories`);

      // The registry is the source of truth: sources removed from it are deleted
      // with their raw items (stories keep their other sources).
      const removedSources = await tx`delete from sources where slug <> all(${SOURCES.map((s) => s.slug)}) returning slug`;
      if (removedSources.length) {
        await tx`update stories set merged_into = null where merged_into in (
          select id from stories s where not exists (select 1 from story_sources ss where ss.story_id = s.id))`;
        await tx`delete from stories s where not exists (select 1 from story_sources ss where ss.story_id = s.id)`;
      }
      log(`[seed] ${SOURCES.length} sources${removedSources.length ? ` (${removedSources.length} removed)` : ''}`);

      // Entities
      for (const e of ENTITIES) {
        const terms = [...new Set([e.name, ...(e.terms || [])].map((t) => t.trim()).filter(Boolean))];
        await tx`
          insert into entities (slug, name, kind, homepage_url, aliases, match_terms, is_featured)
          values (${e.slug}, ${e.name}, ${e.kind}, ${e.url ?? null}, ${e.terms || []}, ${terms}, ${Boolean(e.featured)})
          on conflict (slug) do update set name = excluded.name, kind = excluded.kind, homepage_url = excluded.homepage_url,
            aliases = excluded.aliases, match_terms = excluded.match_terms, is_featured = excluded.is_featured`;
      }
      const removedEntities = await tx`delete from entities where slug <> all(${ENTITIES.map((e) => e.slug)}) returning slug`;
      log(`[seed] ${ENTITIES.length} entities${removedEntities.length ? ` (${removedEntities.length} removed)` : ''}`);

      // Opportunities
      let created = 0;
      for (const o of OPPORTUNITIES) {
        const [existing] = await tx`select id from opportunities where slug = ${o.slug}`;
        if (!existing) {
          await insertOpportunity(tx, o);
          created++;
        } else {
          const { slug: _slug, ...updatable } = opportunityRow(o);
          await tx`update opportunities set ${tx(updatable)} where id = ${existing.id}`;
        }
      }
      log(`[seed] ${OPPORTUNITIES.length} opportunities (${created} new)`);
    });
  } finally {
    await sql.end({ timeout: 5 });
  }
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) {
  const url = process.env.DATABASE_URL_DIRECT || process.env.DATABASE_URL;
  if (!url) {
    console.error('[seed] DATABASE_URL is not set');
    process.exit(1);
  }
  seed(url).catch((err) => {
    console.error('[seed] failed:', err);
    process.exit(1);
  });
}
