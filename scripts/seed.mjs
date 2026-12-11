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
import { CATEGORIES, ENTITIES } from '../db/seed/taxonomy.js';
import { SOURCES, sourceDefaults } from '../db/seed/sources.js';
import { OPPORTUNITIES, VERIFIED_AT } from '../db/seed/opportunities.js';

loadEnv();

export async function seed(url, { log = console.log } = {}) {
  // Transaction poolers (Supabase port 6543) don't support prepared statements.
  const pooled = url === process.env.DATABASE_URL && process.env.DATABASE_POOLER === 'true';
  // Behind a transaction pooler: no prepared statements and no pipelining (see lib/db connectionOptions).
  const sql = postgres(url, { max: 1, prepare: !pooled, ...(pooled ? { max_pipeline: 1 } : {}), onnotice: () => {} });
  try {
    await sql.begin(async (tx) => {
      // Categories (parents first)
      const ordered = [...CATEGORIES].sort((a, b) => (a.parent ? 1 : 0) - (b.parent ? 1 : 0));
      for (const c of ordered) {
        await tx`
          insert into categories (slug, name, parent_slug, description, sort_order)
          values (${c.slug}, ${c.name}, ${c.parent ?? null}, ${c.description}, ${c.sort})
          on conflict (slug) do update set name = excluded.name, parent_slug = excluded.parent_slug,
            description = excluded.description, sort_order = excluded.sort_order`;
      }
      log(`[seed] ${CATEGORIES.length} categories`);

      // Sources
      for (const s of SOURCES) {
        const d = sourceDefaults(s);
        await tx`
          insert into sources (slug, name, publisher, kind, feed_url, homepage_url, tier, default_category, region,
            country, language, is_active, fetch_interval_minutes, attribution, notes, region_scope, config)
          values (${s.slug}, ${s.name}, ${s.publisher}, ${s.kind}, ${s.feedUrl}, ${s.homepageUrl}, ${s.tier}, ${s.category},
            ${s.region}, ${d.country}, ${d.language}, ${d.isActive}, ${d.interval}, ${d.attribution}, ${d.notes}, ${d.regionScope},
            ${tx.json(d.config)})
          on conflict (slug) do update set name = excluded.name, publisher = excluded.publisher, kind = excluded.kind,
            feed_url = excluded.feed_url, homepage_url = excluded.homepage_url, tier = excluded.tier,
            default_category = excluded.default_category, region = excluded.region, country = excluded.country,
            fetch_interval_minutes = excluded.fetch_interval_minutes, attribution = excluded.attribution, notes = excluded.notes,
            region_scope = excluded.region_scope, config = excluded.config,
            -- An explicit isActive:false in the seed (legal/robots/broken) is enforced; otherwise admin toggles are kept.
            is_active = case when excluded.is_active = false then false else sources.is_active end`;
      }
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
        const isDraft = Boolean(o.draft);
        const row = {
          slug: o.slug,
          name: o.name,
          organisation: o.organisation,
          official_url: o.official_url,
          application_url: o.application_url ?? null,
          type: o.type,
          summary: o.summary ?? null,
          benefits: o.benefits ?? null,
          benefit_value_usd: o.benefit_value_usd ?? null,
          benefit_value_text: o.benefit_value_text ?? null,
          duration_text: o.duration_text ?? null,
          is_rolling: Boolean(o.is_rolling),
          manual_status: o.manual_status ?? 'UNKNOWN',
          status_note: o.status_note ?? null,
          geographic_eligibility: o.geographic_eligibility ?? null,
          countries: o.countries ?? [],
          india_eligible: o.india_eligible ?? 'unknown',
          kerala_specific: Boolean(o.kerala_specific),
          company_age_max_years: o.company_age_max_years ?? null,
          funding_requirements: o.funding_requirements ?? null,
          revenue_requirements: o.revenue_requirements ?? null,
          team_requirements: o.team_requirements ?? null,
          industry_restrictions: o.industry_restrictions ?? null,
          required_documents: o.required_documents ?? null,
          terms_restrictions: o.terms_restrictions ?? null,
          how_to_apply: o.how_to_apply ?? null,
          last_verified_at: isDraft ? null : VERIFIED_AT,
          confidence: isDraft ? 'low' : o.confidence ?? 'medium',
          verification_notes: isDraft ? null : (o.verification_notes ?? 'Facts taken from the official programme page on 2026-12-10.'),
          needs_review: isDraft,
          review_reason: o.review_reason ?? null,
          editorial_status: isDraft ? 'draft' : 'published',
          tags: o.tags ?? [],
        };
        const [existing] = await tx`select id from opportunities where slug = ${o.slug}`;
        let id = existing?.id;
        if (!id) {
          [{ id }] = await tx`insert into opportunities ${tx(row)} returning id`;
          created++;
          for (const d of o.deadlines || []) {
            await tx`insert into opportunity_deadlines (opportunity_id, label, due_at, timezone, notes)
                     values (${id}, ${d.label}, ${d.due_at}, ${d.timezone ?? null}, ${d.notes ?? null})`;
          }
          for (const h of o.history || []) {
            await tx`insert into opportunity_status_history (opportunity_id, from_status, to_status, reason, source_url, changed_at)
                     values (${id}, null, ${h.to}, ${h.reason}, ${o.official_url}, ${VERIFIED_AT})`;
          }
          await tx`insert into opportunity_versions (opportunity_id, version, snapshot, change_summary)
                   values (${id}, 1, ${tx.json(row)}, ${o.versionNote ?? (isDraft ? 'Draft created from official URL (unverified).' : 'Initial verified record.')})`;
        } else {
          const { slug: _slug, ...updatable } = row;
          await tx`update opportunities set ${tx(updatable)} where id = ${id}`;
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
