import { CATEGORIES } from '../../db/seed/taxonomy.js';
import { SOURCES, sourceDefaults } from '../../db/seed/sources.js';

/**
 * Writes the built-in categories and sources (db/seed/) into the database:
 * new ones are added, existing ones get the registry's feed URL, tier and
 * settings. It never deletes anything; `npm run db:seed` does the full sync,
 * including removals.
 *
 * An explicit `isActive: false` in the registry (legal, robots or broken) is
 * enforced; otherwise an admin's on/off choice is kept.
 *
 * @param {import('postgres').Sql} tx  a transaction (or connection)
 * @returns {Promise<{categories:number, added:number, updated:number, total:number}>}
 */
export async function upsertRegistry(tx) {
  const ordered = [...CATEGORIES].sort((a, b) => (a.parent ? 1 : 0) - (b.parent ? 1 : 0)); // parents first
  for (const c of ordered) {
    await tx`
      insert into categories (slug, name, parent_slug, description, sort_order)
      values (${c.slug}, ${c.name}, ${c.parent ?? null}, ${c.description}, ${c.sort})
      on conflict (slug) do update set name = excluded.name, parent_slug = excluded.parent_slug,
        description = excluded.description, sort_order = excluded.sort_order`;
  }

  let added = 0;
  for (const s of SOURCES) {
    const d = sourceDefaults(s);
    const [row] = await tx`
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
        is_active = case when excluded.is_active = false then false else sources.is_active end
      returning (xmax = 0) as inserted`;
    if (row?.inserted) added++;
  }
  return { categories: CATEGORIES.length, added, updated: SOURCES.length - added, total: SOURCES.length };
}

/**
 * Called before each news fetch: when the built-in registry has a category or
 * source the database does not have yet (a deploy added it), the registry is
 * written in (see upsertRegistry), so new sources start without anyone pressing
 * a button. Costs two small reads when nothing is new.
 * @param {import('postgres').Sql} sql
 * @returns {Promise<null | {categories:number, added:number, updated:number, total:number}>}
 */
export async function syncNewRegistryEntries(sql) {
  const [cats, srcs] = await Promise.all([sql`select slug from categories`, sql`select slug from sources`]);
  const haveCats = new Set(cats.map((r) => r.slug));
  const haveSrcs = new Set(srcs.map((r) => r.slug));
  const missing = CATEGORIES.some((c) => !haveCats.has(c.slug)) || SOURCES.some((s) => !haveSrcs.has(s.slug));
  if (!missing) return null;
  return sql.begin((tx) => upsertRegistry(tx));
}
