import { getSql } from '../db/index.js';
import { HOT_RANK_SQL } from '../ingestion/score.js';
import { imageKey } from '../ingestion/images.js';

/**
 * Public story queries. These use the privileged connection but ALWAYS filter
 * to status = 'published' (the same rule the anon RLS policy enforces).
 */

const cardColumns = (sql) => sql`
  s.id, s.slug, s.headline, s.dek, s.category, s.regions, s.first_published_at, s.last_source_at,
  s.publisher_count, s.source_count, s.verification_status, s.signals, (s.is_breaking and s.last_source_at > now() - interval '12 hours') as is_breaking, s.maturity,
  s.summary_method, s.importance, s.correction_note, s.image_url, s.image_credit, s.image_kind,
  p.publishers, p.lead_url, p.lead_publisher`;

const publishersLateral = (sql) => sql`
  cross join lateral (
    select array_agg(distinct ss.publisher) as publishers,
           (array_agg(ss.url order by ss.tier, ss.published_at nulls last))[1] as lead_url,
           (array_agg(ss.publisher order by ss.tier, ss.published_at nulls last))[1] as lead_publisher
    from story_sources ss where ss.story_id = s.id
  ) p`;

export async function listStories({
  categories = null,
  excludeCategories = null,
  region = null,
  signal = null, // one signal, or an array: any of them
  entityId = null,
  sort = 'hot',
  days = sort === 'hot' ? 4 : 14,
  limit = 30,
  offset = 0,
  excludeIds = null,
} = {}) {
  const sql = getSql();
  return sql`
    select ${cardColumns(sql)}
    from stories s ${publishersLateral(sql)}
    where s.status = 'published'
      and s.last_source_at > now() - make_interval(days => ${days})
      ${categories ? sql`and s.category = any(${categories})` : sql``}
      ${excludeCategories ? sql`and not (s.category = any(${excludeCategories}))` : sql``}
      ${region ? sql`and ${region} = any(s.regions)` : sql``}
      ${signal ? (Array.isArray(signal) ? sql`and s.signals && ${signal}::text[]` : sql`and ${signal} = any(s.signals)`) : sql``}
      ${entityId ? sql`and exists (select 1 from story_entities se where se.story_id = s.id and se.entity_id = ${entityId})` : sql``}
      ${excludeIds?.length ? sql`and not (s.id = any(${excludeIds}::uuid[]))` : sql``}
    order by ${sort === 'latest' ? sql`s.first_published_at desc` : sql`${sql.unsafe(HOT_RANK_SQL)} desc, s.first_published_at desc`}
    limit ${limit} offset ${offset}`;
}

export async function countStories({ categories = null, region = null, days = 14 } = {}) {
  const sql = getSql();
  const [{ n }] = await sql`
    select count(*)::int as n from stories s
    where s.status = 'published' and s.last_source_at > now() - make_interval(days => ${days})
      ${categories ? sql`and s.category = any(${categories})` : sql``}
      ${region ? sql`and ${region} = any(s.regions)` : sql``}`;
  return n;
}

export async function getStoryBySlug(slug) {
  const sql = getSql();
  const [story] = await sql`
    select s.*, (s.is_breaking and s.last_source_at > now() - interval '12 hours') as breaking_now,
           p.publishers, p.lead_url, p.lead_publisher
    from stories s ${publishersLateral(sql)}
    where s.slug = ${slug} and s.status in ('published', 'merged', 'retracted')`;
  if (!story) return null;
  if (story.status === 'merged' && story.merged_into) {
    const [t] = await sql`select slug from stories where id = ${story.merged_into}`;
    return { redirectTo: t?.slug ?? null };
  }
  const [sources, entities, versions] = await Promise.all([
    sql`
      select ss.url, ss.title, ss.publisher, ss.published_at, ss.tier, ss.role, ss.is_primary,
             src.slug as source_slug, src.attribution, src.homepage_url, ri.snippet, ri.image_url
      from story_sources ss join sources src on src.id = ss.source_id
      left join raw_items ri on ri.id = ss.raw_item_id
      where ss.story_id = ${story.id}
      order by ss.tier asc, ss.published_at asc nulls last`,
    sql`
      select e.id, e.slug, e.name, e.kind from story_entities se join entities e on e.id = se.entity_id
      where se.story_id = ${story.id} order by se.salience desc, e.name limit 12`,
    sql`select version, change_note, created_at from story_versions where story_id = ${story.id} order by version desc limit 10`,
  ]);
  // A report's picture that another story shows (or that was retired) is not shown here again.
  const urls = [...new Set(sources.map((x) => x.image_url).filter(Boolean))];
  if (urls.length) {
    const keys = urls.map(imageKey);
    const taken = new Set(
      (await sql`
        select image_url as url from stories where image_url = any(${urls}) and id <> ${story.id}
        union select url from generic_images where url = any(${urls}) or url = any(${keys})`).map((r) => r.url),
    );
    for (const x of sources) if (x.image_url && (taken.has(x.image_url) || taken.has(imageKey(x.image_url)))) x.image_url = null;
  }
  return { ...story, sources, entities, versions };
}

/** Stories that share entities with the given story (or the same category as fallback). */
export async function relatedStories(story, limit = 6) {
  const sql = getSql();
  const ids = story.entities.map((e) => e.id);
  return sql`
    select ${cardColumns(sql)}
    from stories s ${publishersLateral(sql)}
    where s.status = 'published' and s.id <> ${story.id}
      and s.last_source_at > now() - interval '21 days'
      and ${ids.length ? sql`exists (select 1 from story_entities se where se.story_id = s.id and se.entity_id = any(${ids}::uuid[]))` : sql`s.category = ${story.category}`}
    order by ${sql.unsafe(HOT_RANK_SQL)} desc
    limit ${limit}`;
}

export async function breakingStories(limit = 3) {
  const sql = getSql();
  return sql`
    select ${cardColumns(sql)} from stories s ${publishersLateral(sql)}
    where s.status = 'published' and s.is_breaking and s.last_source_at > now() - interval '12 hours'
    order by s.last_source_at desc limit ${limit}`;
}

/**
 * Personalised feed. Ranking = hot rank × (1 + boosts); each item carries the
 * reasons it was recommended. A share of globally important stories is always
 * kept (exploration), so the feed never becomes a filter bubble.
 */
export async function forYouStories(userId, prefs, { limit = 30 } = {}) {
  const sql = getSql();
  const interests = prefs?.interests?.length ? prefs.interests : null;
  const regions = prefs?.regions?.length ? prefs.regions.filter((r) => r !== 'global') : [];
  const rows = await sql`
    with scored as (
      select ${cardColumns(sql)},
        ${interests ? sql`(s.category = any(${interests}))` : sql`false`} as m_interest,
        ${regions.length ? sql`(s.regions && ${regions}::text[])` : sql`false`} as m_region,
        (select array_agg(distinct e.name) from story_entities se
           join follows f on f.entity_id = se.entity_id and f.user_id = ${userId}
           join entities e on e.id = se.entity_id
         where se.story_id = s.id) as followed,
        ${sql.unsafe(HOT_RANK_SQL)} as hot
      from stories s ${publishersLateral(sql)}
      where s.status = 'published' and s.last_source_at > now() - interval '4 days'
    )
    select *, hot * (1 + 0.7 * m_interest::int + 0.5 * m_region::int + 1.2 * (followed is not null)::int) as personal_score
    from scored
    where m_interest or m_region or followed is not null or hot >= (select percentile_cont(0.97) within group (order by hot) from scored)
    order by personal_score desc
    limit ${limit}`;
  return rows.map((r) => {
    const reasons = [];
    if (r.followed?.length) reasons.push(`You follow ${r.followed.slice(0, 2).join(', ')}`);
    if (r.m_interest) reasons.push('Matches your interests');
    if (r.m_region) reasons.push(`Relevant to ${r.regions.filter((x) => regions.includes(x)).join(' & ')}`);
    if (!reasons.length) reasons.push('One of today’s most important stories');
    return { ...r, reasons };
  });
}

export async function homepageSections() {
  const [top, actionable, ai, apps, developers, security, startups, india, industry, latest, launches, world, markets] = await Promise.all([
    listStories({ limit: 20, days: 2 }),
    listStories({ signal: 'actionable', limit: 6, days: 7 }),
    // Larger pools than shown: the home page drops stories already listed higher up.
    listStories({ categories: ['ai'], limit: 14 }),
    listStories({ categories: ['apps', 'devices'], limit: 14 }),
    listStories({ categories: ['developers', 'tools'], limit: 14 }),
    listStories({ categories: ['security'], limit: 14 }),
    listStories({ categories: ['startups'], limit: 14 }),
    listStories({ region: 'india', limit: 14 }),
    listStories({ categories: ['industry', 'research'], limit: 14 }),
    listStories({ sort: 'latest', limit: 10, days: 1 }),
    // New companies, products, funding and free offers.
    listStories({ signal: ['launch', 'funding', 'free', 'early_access'], categories: ['startups', 'tools', 'ai', 'apps', 'developers'], limit: 16, days: 2 }),
    // Every country beyond the US, the UK and India; and tech stocks, earnings and crypto for traders.
    listStories({ region: 'world', limit: 14 }),
    listStories({ categories: ['markets'], limit: 14 }),
  ]);
  return { launches, top, actionable, ai, apps, developers, security, startups, india, industry, latest, world, markets };
}

export async function storyCountsSince(hours = 24) {
  const sql = getSql();
  const [r] = await sql`
    select count(*)::int as stories,
           count(*) filter (where verification_status in ('corroborated', 'primary_confirmed'))::int as verified,
           (select count(*)::int from sources where is_active and kind <> 'youtube') as sources,
           max(last_source_at) as latest
    from stories where status = 'published' and first_published_at > now() - make_interval(hours => ${hours})`;
  return r;
}
