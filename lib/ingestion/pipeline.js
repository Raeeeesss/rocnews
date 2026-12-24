import { getSql } from '../db/index.js';
import { minFetchMinutes } from '../env.js';
import { log } from '../log.js';
import { canonicalizeUrl, isSafeHttpUrl, sha256 } from '../url.js';
import { truncate, firstSentences, normalizeTitle, slugify, titleTokens } from '../text.js';
import { runAdapter, mapLimit, rememberFeed } from './adapters.js';
import { ACTIONABLE_SIGNALS, classify, isTechNews, notAnOffer, TECH_CHECK_FEEDS, WORLD_PATTERN } from './classify.js';
import { syncNewRegistryEntries } from '../sources/registry-sync.js';
import { syncNewOpportunities } from '../opportunities/seed-sync.js';
import { buildEntityMatcher } from './entities.js';
import { findClusterMatch } from './cluster.js';
import { scoreStory, deriveVerification, publicationDecision } from './score.js';
import { extractOpportunitySignals } from '../opportunities/candidates.js';
import { cleanImageUrl, imageAvailable, retireImage } from './images.js';

const MAX_ITEM_AGE_HOURS = 72;
const MAX_ITEMS_PER_SOURCE = 60;
const STORY_CANDIDATE_WINDOW_HOURS = 72;

/**
 * Normalise a parsed feed item into a raw_items row (or null if unusable).
 * Exported for tests.
 */
export function normalizeItem(item, source, now = new Date()) {
  const url = String(item.url || '').trim();
  const title = truncate(item.title || '', 300);
  if (!title || !isSafeHttpUrl(url)) return { skip: 'invalid_url_or_title' };
  const canonical = canonicalizeUrl(url);
  if (!canonical) return { skip: 'invalid_url' };

  let publishedAt = item.publishedAt instanceof Date && !Number.isNaN(item.publishedAt.getTime()) ? item.publishedAt : null;
  if (publishedAt && publishedAt.getTime() > now.getTime() + 2 * 3600000) publishedAt = now; // clamp future dates
  if (publishedAt && now.getTime() - publishedAt.getTime() > MAX_ITEM_AGE_HOURS * 3600000) return { skip: 'too_old' };

  return {
    row: {
      source_id: source.id,
      guid: truncate(item.guid || url, 500),
      url,
      url_hash: sha256(canonical),
      title,
      snippet: item.summary ? truncate(item.summary, 600) : null,
      author: item.author ? truncate(item.author, 200) : null,
      published_at: publishedAt,
      image_url: cleanImageUrl(item.image, url),
      meta: { ...(item.meta || {}), ...(publishedAt ? {} : { date_missing: true }) },
    },
  };
}

function shortId() {
  return Math.random().toString(36).slice(2, 8);
}

/** How long a server keeps its matching data before reading all of it again. */
const CONTEXT_FULL_RELOAD_MS = 60 * 60_000;
let contextCache = null;

/**
 * Matching data for a run: the entity matcher and the stories of the last three
 * days (id and headline are all clustering needs). Ingest runs every minute, so a
 * warm server keeps this between runs and each run reads only the stories written
 * since the last one (a two-minute overlap, duplicates ignored); everything is read
 * again once an hour, which also drops stories that left the window.
 */
async function loadContext(sql) {
  const cached = contextCache;
  if (cached && Date.now() - cached.fullAt < CONTEXT_FULL_RELOAD_MS) {
    const since = new Date(cached.checkedAt - 2 * 60_000);
    cached.checkedAt = Date.now();
    const rows = await sql`
      select id, headline, category from stories
      where created_at > ${since} and status in ('published', 'draft')
      order by created_at asc`;
    if (rows.length) {
      const have = new Set(cached.ctx.candidates.map((c) => c.id));
      for (const r of rows) if (!have.has(r.id)) cached.ctx.candidates.unshift(r);
    }
    return cached.ctx;
  }
  const startedAt = Date.now();
  const entities = await sql`select id, slug, name, kind, match_terms from entities`;
  const candidates = await sql`
    select id, headline, category
    from stories
    where first_published_at > now() - make_interval(hours => ${STORY_CANDIDATE_WINDOW_HOURS})
      and status in ('published', 'draft')
    order by first_published_at desc
    limit 4000`;
  const ctx = { matchEntities: buildEntityMatcher(entities), candidates: [...candidates] };
  contextCache = { ctx, fullAt: startedAt, checkedAt: startedAt };
  log.info('ingest.context_loaded', { stories: candidates.length, entities: entities.length });
  return ctx;
}

async function recomputeStory(sql, storyId) {
  const [agg] = await sql`
    select count(*)::int as source_count,
           count(distinct publisher)::int as publisher_count,
           min(tier)::int as best_tier,
           max(coalesce(published_at, added_at)) as last_source_at,
           min(coalesce(published_at, added_at)) as first_at,
           count(*) filter (where added_at > now() - interval '3 hours' or published_at > now() - interval '3 hours')::int as recent_publishers
    from story_sources where story_id = ${storyId}`;
  const [story] = await sql`select category, signals, status, verification_status, first_published_at from stories where id = ${storyId}`;
  if (!story) return;
  // Breaking alerts reach every reader, so the bar is high: four independent publishers
  // within three hours, or three when one of them is the official source.
  const isBreaking =
    (agg.publisher_count >= 4 || (agg.publisher_count >= 3 && agg.best_tier === 1)) && agg.best_tier <= 2 &&
    new Date(agg.last_source_at) - new Date(story.first_published_at) < 3 * 3600000 &&
    story.category !== 'research';
  const { importance, breakdown } = scoreStory({ ...agg, category: story.category, signals: story.signals, is_breaking: isBreaking });
  const { verification_status, confidence } = deriveVerification({ ...agg, current: story.verification_status });
  const nextStatus = story.status === 'draft' ? publicationDecision(agg) : story.status;
  await sql`
    update stories set
      source_count = ${agg.source_count}, publisher_count = ${agg.publisher_count}, best_tier = ${agg.best_tier},
      last_source_at = greatest(last_source_at, ${agg.last_source_at}),
      importance = ${importance}, score_breakdown = ${sql.json(breakdown)}, is_breaking = ${isBreaking},
      verification_status = ${verification_status}, confidence = ${confidence}, status = ${nextStatus},
      needs_enrichment = case when summary_method = 'editor' then false else needs_enrichment or ${agg.source_count > 1} end
    where id = ${storyId}`;
}

async function createStory(sql, raw, source, cls, matchedEntities) {
  const signals = cls.signals;
  const best_tier = source.tier;
  const { importance, breakdown } = scoreStory({ best_tier, publisher_count: 1, category: cls.category, signals });
  const { verification_status, confidence } = deriveVerification({ best_tier, publisher_count: 1 });
  const status = publicationDecision({ best_tier });
  const published = raw.published_at || new Date();
  const image = raw.image_url && (await imageAvailable(sql, raw.image_url, { publisher: source.publisher })) ? raw.image_url : null;
  const [story] = await sql`
    insert into stories (slug, headline, title_norm, dek, excerpt, excerpt_publisher, category, regions,
      first_published_at, last_source_at, verification_status, confidence, maturity, best_tier, importance,
      score_breakdown, signals, status, summary_method, image_url, image_credit, image_kind, image_tier)
    values (${`${slugify(raw.title, 70)}-${shortId()}`}, ${raw.title}, ${normalizeTitle(raw.title)},
      ${raw.snippet ? firstSentences(raw.snippet, 2, 300) : null}, ${raw.snippet ? truncate(raw.snippet, 300) : null}, ${source.publisher},
      ${cls.category}, ${cls.regions}, ${published}, ${published}, ${verification_status}, ${confidence}, ${cls.maturity},
      ${best_tier}, ${importance}, ${sql.json(breakdown)}, ${signals}, ${status}, 'extractive',
      ${image}, ${image ? truncate(source.publisher, 120) : null}, ${image ? 'feed' : null}, ${image ? source.tier : null})
    returning id, headline, category`;
  await linkSource(sql, story.id, raw, source, true);
  for (const e of matchedEntities) {
    await sql`insert into story_entities (story_id, entity_id, salience) values (${story.id}, ${e.id}, ${e.salience}) on conflict do nothing`;
  }
  return story;
}

async function linkSource(sql, storyId, raw, source, isFirst) {
  await sql`
    insert into story_sources (story_id, raw_item_id, source_id, url, title, publisher, published_at, tier, is_primary, role)
    values (${storyId}, ${raw.id}, ${source.id}, ${raw.url}, ${raw.title}, ${source.publisher}, ${raw.published_at},
      ${source.tier}, ${source.tier === 1}, ${source.tier === 1 ? 'primary' : source.tier >= 4 ? 'discovery' : 'supporting'})
    on conflict do nothing`;
  await sql`update raw_items set story_id = ${storyId}, status = 'clustered' where id = ${raw.id}`;
  if (!isFirst) return;
}

async function attachToStory(sql, match, raw, source, cls, matchedEntities) {
  const story = match.story;
  await linkSource(sql, story.id, raw, source, false);
  // Merge signals and regions; prefer the most authoritative source's headline/excerpt.
  await sql`
    update stories set
      signals = (select array(select distinct unnest(signals || ${cls.signals}::text[]))),
      regions = (select array(select distinct unnest(regions || ${cls.regions}::text[]))),
      headline = case when ${source.tier} < best_tier then ${raw.title} else headline end,
      title_norm = case when ${source.tier} < best_tier then ${normalizeTitle(raw.title)} else title_norm end,
      excerpt = case when ${source.tier} < best_tier and ${raw.snippet}::text is not null then ${raw.snippet ? truncate(raw.snippet, 300) : null} else excerpt end,
      excerpt_publisher = case when ${source.tier} < best_tier and ${raw.snippet}::text is not null then ${source.publisher} else excerpt_publisher end,
      maturity = coalesce(maturity, ${cls.maturity})
    where id = ${story.id}`;
  // Picture: keep an editor's choice; otherwise take this publisher's image when the
  // story has none yet, or when this publisher is more authoritative than the current one.
  // A replaced picture is never used again on another story.
  if (raw.image_url && (await imageAvailable(sql, raw.image_url, { storyId: story.id, publisher: source.publisher }))) {
    const [replaced] = await sql`
      update stories s set image_url = ${raw.image_url}, image_credit = ${truncate(source.publisher, 120)}, image_kind = 'feed', image_tier = ${source.tier}
      from (select id, image_url as old_url from stories where id = ${story.id}) o
      where s.id = o.id and (s.image_kind is distinct from 'editor')
        and (s.image_url is null or ${source.tier} < coalesce(s.image_tier, 9))
      returning o.old_url`;
    if (replaced?.old_url && replaced.old_url !== raw.image_url) await retireImage(sql, replaced.old_url, { fromStories: false });
  }
  for (const e of matchedEntities) {
    await sql`insert into story_entities (story_id, entity_id, salience) values (${story.id}, ${e.id}, ${e.salience})
              on conflict (story_id, entity_id) do update set salience = greatest(story_entities.salience, excluded.salience)`;
  }
  await recomputeStory(sql, story.id);
}

async function upsertDiscoveries(sql, source, discoveries) {
  let created = 0;
  for (const d of discoveries) {
    if (!d?.title || !isSafeHttpUrl(d.url) || !d.external_id) continue;
    const [r] = await sql`
      insert into discoveries (kind, external_id, source_id, title, url, description, authors, license, maturity,
        metrics, tags, category, published_at, score)
      values (${d.kind}, ${String(d.external_id).slice(0, 300)}, ${source.id}, ${truncate(d.title, 300)}, ${d.url},
        ${d.description}, ${d.authors ? truncate(d.authors, 300) : null}, ${d.license}, ${d.maturity}, ${sql.json(d.metrics || {})},
        ${d.tags || []}, ${d.category}, ${d.published_at}, ${d.score ?? 0})
      on conflict (kind, external_id) do update set
        metrics = excluded.metrics, score = excluded.score, last_seen_at = now(),
        description = coalesce(excluded.description, discoveries.description),
        license = coalesce(excluded.license, discoveries.license)
      returning (xmax = 0) as inserted`;
    if (r?.inserted) created++;
  }
  return created;
}

/**
 * Videos from an official channel. Each new video is matched to a story when
 * one from the three days around it shares a company or product and at least
 * two headline words; it is shown with that story and in the Videos strip.
 */
async function upsertVideos(sql, source, videos, ctx) {
  let created = 0;
  for (const v of videos) {
    const [row] = await sql`
      insert into videos (video_id, source_id, channel, title, description, published_at, category)
      values (${v.video_id}, ${source.id}, ${source.config?.channel || source.publisher}, ${v.title}, ${v.description}, ${v.published_at}, ${source.default_category})
      on conflict (video_id) do update set title = excluded.title, description = excluded.description
      returning id, story_id, (xmax = 0) as inserted`;
    if (!row) continue;
    if (row.inserted) created++;
    if (row.story_id) continue;
    const entityIds = ctx.matchEntities(v.title, v.description || '').map((e) => e.id);
    if (!entityIds.length) continue;
    const words = new Set(titleTokens(v.title));
    const candidates = await sql`
      select s.id, s.headline from stories s
      where s.status = 'published'
        and s.first_published_at between ${new Date(v.published_at.getTime() - 3 * 86400000)} and ${new Date(v.published_at.getTime() + 3 * 86400000)}
        and exists (select 1 from story_entities se where se.story_id = s.id and se.entity_id = any(${entityIds}))
      order by s.importance desc limit 20`;
    const best = candidates
      .map((c) => ({ id: c.id, overlap: titleTokens(c.headline).filter((w) => words.has(w)).length }))
      .sort((a, b) => b.overlap - a.overlap)[0];
    if (best && best.overlap >= 2) await sql`update videos set story_id = ${best.id} where id = ${row.id}`;
  }
  return created;
}

/**
 * Seconds until a source is fetched again. A working source comes back after its
 * interval (never sooner than MIN_FETCH_MINUTES, see minFetchMinutes) give or take
 * 15%, so sources drift apart and each run of the minute timer fetches a few of
 * them: new stories (and their alerts) arrive through the hour instead of all at
 * once. A failing source backs off: interval × 2^failures, capped at 24 hours.
 * Exported for tests.
 */
export function nextFetchSeconds(intervalMinutes, { ok = true, failures = 0, random = Math.random, floorMinutes = minFetchMinutes() } = {}) {
  const interval = Math.max(5, floorMinutes, Number(intervalMinutes) || 30);
  if (!ok) return Math.min(24 * 60, interval * 2 ** Math.min(failures, 6)) * 60;
  return Math.round(interval * 60 * (0.85 + 0.3 * random()));
}

async function recordHealth(sql, source, { ok, status, durationMs, found = 0, created = 0, error = null, etag, lastModified }) {
  const failures = ok ? 0 : source.consecutive_failures + 1;
  const delaySeconds = nextFetchSeconds(source.fetch_interval_minutes, { ok, failures });
  await sql`
    update sources set
      last_fetched_at = now(),
      last_success_at = case when ${ok} then now() else last_success_at end,
      last_error = ${ok ? null : String(error).slice(0, 500)},
      consecutive_failures = ${failures},
      next_fetch_at = now() + make_interval(secs => ${delaySeconds}),
      items_last_run = ${created},
      etag = case when ${ok} then coalesce(${etag ?? null}, etag) else etag end,
      last_modified = case when ${ok} then coalesce(${lastModified ?? null}, last_modified) else last_modified end
    where id = ${source.id}`;
  await sql`
    insert into source_health_checks (source_id, ok, http_status, duration_ms, items_found, items_new, error)
    values (${source.id}, ${ok}, ${status ?? null}, ${durationMs ?? null}, ${found}, ${created}, ${ok ? null : String(error).slice(0, 500)})`;
}

const pageHash = (loc) => sha256(canonicalizeUrl(loc) || loc);

/** Sitemap pages not yet checked at their current lastmod. */
async function unseenSitemapPages(sql, source, entries) {
  if (!entries.length) return entries;
  const rows = await sql`
    select url_hash, lastmod from sitemap_seen
    where source_id = ${source.id} and url_hash = any(${entries.map((e) => pageHash(e.loc))})`;
  const seen = new Map(rows.map((r) => [r.url_hash, r.lastmod ? new Date(r.lastmod).getTime() : 0]));
  return entries.filter((e) => {
    const at = seen.get(pageHash(e.loc));
    return at === undefined || (e.lastmod && e.lastmod.getTime() > at);
  });
}

async function markSitemapChecked(sql, source, entries) {
  for (const e of entries) {
    await sql`
      insert into sitemap_seen (source_id, url_hash, lastmod) values (${source.id}, ${pageHash(e.loc)}, ${e.lastmod})
      on conflict (source_id, url_hash) do update set lastmod = excluded.lastmod, checked_at = now()`;
  }
}

/** Process one source end to end. */
/** The feed items already stored (same URL anywhere, or same guid from this source), in one query. */
async function storedItems(sql, source, rows) {
  if (!rows.length) return { hashes: new Set(), guids: new Set() };
  const found = await sql`
    select url_hash, case when source_id = ${source.id} then guid end as guid from raw_items
    where url_hash = any(${rows.map((r) => r.url_hash)})
       or (source_id = ${source.id} and guid = any(${rows.map((r) => r.guid)}))`;
  return { hashes: new Set(found.map((r) => r.url_hash)), guids: new Set(found.map((r) => r.guid).filter(Boolean)) };
}

/**
 * Fetch one source and store its new items. `ctx` (entities and recent stories
 * for matching) may be a function that loads it: it is then loaded only when
 * the source has something new, so a feed with nothing new costs one query.
 */
export async function ingestSource(sql, source, ctx) {
  const getCtx = typeof ctx === 'function' ? ctx : async () => ctx;
  const stats = { source: source.slug, found: 0, new: 0, stories_created: 0, stories_updated: 0, discoveries_new: 0, skipped: {} };
  let result;
  try {
    result = await runAdapter(source, { unseen: (entries) => unseenSitemapPages(sql, source, entries) });
    if (result.checked?.length) await markSitemapChecked(sql, source, result.checked);
  } catch (err) {
    await recordHealth(sql, source, { ok: false, status: err.status, error: err.message });
    stats.error = err.message;
    return stats;
  }

  if (result.discoveries?.length) stats.discoveries_new = await upsertDiscoveries(sql, source, result.discoveries);
  if (result.videos?.length) stats.videos_new = await upsertVideos(sql, source, result.videos, await getCtx());

  const items = (result.items || [])
    .slice()
    .sort((a, b) => (b.publishedAt?.getTime?.() || 0) - (a.publishedAt?.getTime?.() || 0))
    .slice(0, MAX_ITEMS_PER_SOURCE);
  stats.found = items.length + (result.discoveries?.length || 0);

  const usable = [];
  for (const item of items) {
    const n = normalizeItem(item, source);
    if (n.skip) stats.skipped[n.skip] = (stats.skipped[n.skip] || 0) + 1;
    else usable.push(n.row);
  }
  const stored = await storedItems(sql, source, usable);
  const fresh = usable.filter((r) => !stored.hashes.has(r.url_hash) && !stored.guids.has(r.guid));
  // Loaded before anything is written: if it fails, the run fails and these items are tried again.
  const context = fresh.length ? await getCtx() : null;

  for (const r of fresh) {
    const row = { ...r, meta: sql.json(r.meta) };
    const [raw] = await sql`
      insert into raw_items ${sql(row, 'source_id', 'guid', 'url', 'url_hash', 'title', 'snippet', 'author', 'published_at', 'image_url', 'meta')}
      on conflict do nothing
      returning id, url, title, snippet, published_at, image_url`;
    if (!raw) continue; // duplicate (same URL anywhere, or same guid for this source)

    const cls = classify({ title: raw.title, summary: raw.snippet || '' }, source);
    if (cls.skip) {
      // Shopping posts and off-topic community items: kept as discarded so they are never re-processed.
      stats.skipped[cls.skip] = (stats.skipped[cls.skip] || 0) + 1;
      await sql`update raw_items set status = 'discarded', discard_reason = ${cls.skip} where id = ${raw.id}`;
      continue;
    }
    stats.new++;

    try {
      const matched = context.matchEntities(raw.title, raw.snippet || '');
      const match = findClusterMatch({ title: raw.title, category: cls.category }, context.candidates);
      if (match) {
        await attachToStory(sql, match, raw, source, cls, matched);
        stats.stories_updated++;
      } else {
        const story = await createStory(sql, raw, source, cls, matched);
        context.candidates.unshift({ id: story.id, headline: story.headline, category: story.category });
        stats.stories_created++;
      }
      const opp = extractOpportunitySignals({ title: raw.title, summary: raw.snippet || '' });
      if (opp && cls.category !== 'research') {
        await sql`
          insert into opportunity_candidates (raw_item_id, title, url, publisher, signals, extracted)
          values (${raw.id}, ${raw.title}, ${raw.url}, ${source.publisher}, ${opp.signals}, ${sql.json(opp.extracted)})
          on conflict (url) do nothing`;
      }
    } catch (err) {
      log.error('ingest.item_failed', { source: source.slug, raw_item: raw.id, error: err });
      await sql`update raw_items set status = 'discarded', discard_reason = ${String(err.message).slice(0, 200)} where id = ${raw.id}`;
    }
  }

  await recordHealth(sql, source, {
    ok: true, status: result.status, durationMs: result.durationMs, found: stats.found,
    created: stats.new + stats.discoveries_new, etag: result.etag, lastModified: result.lastModified,
  });
  rememberFeed(source.id, result.bodyHash);
  if (result.unchanged) stats.unchanged = true;
  return stats;
}

/**
 * Ingest all due sources (or the given slugs). Sources are fetched with
 * bounded concurrency; the database work for each source is sequential so
 * clustering sees stories created earlier in the run. Runs every minute: most
 * runs find a handful of sources due (their fetch times are spread, see
 * nextFetchSeconds), so new stories come in through the hour.
 */
let registryChecked = false;
let opportunitiesChecked = false;

export async function runIngest({ slugs = null, limit = 80, concurrency = 6, force = false } = {}) {
  const sql = getSql();
  // Sources and categories added to the built-in registry start by themselves after a deploy:
  // checked once per server (the registry only changes with a deploy, which starts new servers).
  // Built-in programmes ("Act now") a deploy added go live the same way.
  const registry = !slugs?.length && !registryChecked ? await syncNewRegistryEntries(sql).then((r) => {
    registryChecked = true;
    return r;
  }).catch((err) => {
    log.warn('ingest.registry_sync_failed', { error: err.message });
    return null;
  }) : null;
  if (!slugs?.length && !opportunitiesChecked) {
    await syncNewOpportunities(sql).then((added) => {
      opportunitiesChecked = true;
      if (added) log.info('ingest.opportunities_added', { added });
    }).catch((err) => log.warn('ingest.opportunities_sync_failed', { error: err.message }));
  }
  const sources = slugs?.length
    ? await sql`select * from sources where slug = any(${slugs}) and kind <> 'manual'`
    : await sql`
        select * from sources
        where is_active and kind <> 'manual'
          and (kind <> 'youtube' or ${Boolean(process.env.YOUTUBE_API_KEY)})
          and (${force} or next_fetch_at <= now())
        order by next_fetch_at asc
        limit ${limit}`;
  let loading = null;
  const ctx = () => (loading ??= loadContext(sql));
  const totals = { sources: sources.length, new_items: 0, stories_created: 0, stories_updated: 0, discoveries_new: 0, failed: 0, per_source: [] };

  // Fetch-heavy adapters run concurrently; arXiv must be ≥3s apart (only one source, so fine).
  await mapLimit(sources, concurrency, async (source) => {
    const s = await ingestSource(sql, source, ctx);
    totals.new_items += s.new;
    totals.stories_created += s.stories_created;
    totals.stories_updated += s.stories_updated;
    totals.discoveries_new += s.discoveries_new;
    if (s.error) totals.failed++;
    totals.per_source.push(s);
  });
  if (registry?.added) totals.sources_added = registry.added;
  if (sources.length) log.info('ingest.done', { ...totals, per_source: undefined });
  return totals;
}

/** The one-off re-checks of older stories (tech check, World tag); hourly, they stop by themselves. */
export async function runStoryRechecks() {
  const sql = getSql();
  return { off_topic_hidden: await hideOffTopicStories(sql), world_tagged: await tagWorldStories(sql), false_offers: await clearFalseOffers(sql) };
}

// When notAnOffer() (classify.js) took over: stories from before it may still say "Apply now".
const OFFER_CHECK_SINCE = '2026-12-25T00:00:00Z';

/**
 * Takes "Apply now" and "Deadline" off recent stories that are nothing to apply
 * for (a trade truce, projects already chosen), and ranks them again without the
 * boost. Fixed stories no longer match, so this stops by itself.
 * @returns {Promise<number>} how many were corrected
 */
export async function clearFalseOffers(sql) {
  const rows = await sql`
    select id, headline, coalesce(dek, '') || ' ' || coalesce(excerpt, '') as text, signals, needs_enrichment from stories
    where status = 'published' and signals && array['opportunity', 'deadline']
      and created_at < ${OFFER_CHECK_SINCE}::timestamptz and first_published_at > now() - interval '7 days'
      and exists (select 1 from story_sources ss where ss.story_id = stories.id)`;
  const wrong = rows.filter((r) => notAnOffer(r.headline, `${r.headline} ${r.text}`));
  for (const r of wrong) {
    let signals = r.signals.filter((s) => !['opportunity', 'deadline', 'actionable'].includes(s));
    if (signals.some((s) => ACTIONABLE_SIGNALS.includes(s))) signals = [...signals, 'actionable'];
    await sql`update stories set signals = ${signals} where id = ${r.id}`;
    await recomputeStory(sql, r.id);
    // Only the tags and the rank changed: no need to have the story written again.
    await sql`update stories set needs_enrichment = ${r.needs_enrichment} where id = ${r.id}`;
  }
  if (wrong.length) log.info('ingest.false_offers_cleared', { count: wrong.length });
  return wrong.length;
}

// When the current technology check (classify.js) took over: stories published before it,
// from outlets that must read as tech news, are checked again once. First set on
// 2026-12-13; moved on 2026-12-14 when the check became stricter (no fuel prices, toy
// makers or plain business news) and more outlets joined it.
const TECH_CHECK_SINCE = '2026-12-15T06:00:00Z';

/**
 * Stories published before that check, only from those outlets, that are not
 * technology news (royal family, protests, trade, music): hidden, once each,
 * with an audit entry. Staff can show one again in Admin; it is not hidden again.
 * @returns {Promise<number>} how many were hidden
 */
export async function hideOffTopicStories(sql) {
  const rows = await sql`
    select s.id, s.headline, coalesce(s.excerpt, '') as excerpt
    from stories s
    where s.status = 'published' and s.summary_method <> 'editor'
      and s.created_at < ${TECH_CHECK_SINCE}::timestamptz
      and s.first_published_at > now() - interval '5 days'
      and not exists (select 1 from audit_logs a where a.target_type = 'story' and a.target_id = s.id::text)
      and not exists (
        select 1 from story_sources ss join sources src on src.id = ss.source_id
        where ss.story_id = s.id
          and not (src.slug = any(${[...TECH_CHECK_FEEDS]}) or coalesce(src.config->>'requireTechMatch', '') = 'true'))`;
  const off = rows.filter((r) => !isTechNews(r.headline, r.excerpt));
  for (const r of off) {
    await sql`update stories set status = 'hidden' where id = ${r.id} and status = 'published'`;
    await sql`
      insert into audit_logs (action, target_type, target_id, details)
      values ('story.hidden_off_topic', 'story', ${r.id}, ${sql.json({ headline: r.headline, reason: 'not technology news (general outlet)' })})`;
  }
  if (off.length) log.info('ingest.off_topic_hidden', { count: off.length });
  return off.length;
}

/**
 * Stories from before the World section existed get its tag when their headline
 * is about a place outside the US, the UK and India, so the section starts full.
 * Only stories of the last three days are looked at, so this stops by itself.
 * @returns {Promise<number>} how many were tagged
 */
export async function tagWorldStories(sql) {
  const rows = await sql`
    select id, headline from stories
    where status = 'published' and not ('world' = any(regions))
      and created_at < ${TECH_CHECK_SINCE}::timestamptz
      and first_published_at > now() - interval '3 days'`;
  const ids = rows.filter((r) => WORLD_PATTERN.test(r.headline)).map((r) => r.id);
  if (!ids.length) return 0;
  await sql`update stories set regions = array_append(regions, 'world') where id = any(${ids}::uuid[]) and not ('world' = any(regions))`;
  return ids.length;
}
