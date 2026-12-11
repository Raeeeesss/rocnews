import { STOPWORDS } from '../text.js';

/**
 * Intent parsing + retrieval for Ask RocNews. Retrieval works without AI;
 * the AI layer only synthesises over what is retrieved here.
 */

const OPPORTUNITY_WORDS = /\b(programmes?|programs?|grants?|credits?|apply|application|applications|deadlines?|accelerators?|incubators?|fellowships?|scholarships?|internships?|funding schemes?|opportunit(y|ies)|hackathons?|competitions?|perks?|benefits?|free)\b/i;
const TOOL_WORDS = /\b(tools?|libraries|library|frameworks?|repos?|repositories|open[- ]source|models?|launch(es|ed)?|products?)\b/i;
const PAPER_WORDS = /\b(papers?|research|arxiv|studies|study)\b/i;
const CATEGORY_MAP = [
  ['security', /\b(security|cyber|vulnerab\w*|breach\w*|ransomware|zero[- ]day|cve|patch(es)?)\b/i],
  ['ai', /\b(ai|artificial intelligence|llms?|models?|agents?|chatgpt|claude|gemini|openai|anthropic)\b/i],
  ['apps', /\b(whatsapp|instagram|android|ios|windows|chrome|telegram|apps?|features?|beta|rollout)\b/i],
  ['devices', /\b(phones?|iphone|pixel|galaxy|laptops?|chips?|gadgets?|devices?)\b/i],
  ['developers', /\b(developers?|api|sdk|frameworks?|javascript|typescript|python|rust|kubernetes|cloud)\b/i],
  ['startups', /\b(startups?|founders?|funding|raised|seed|series [a-e])\b/i],
  ['industry', /\b(layoffs?|acquisitions?|antitrust|regulation|policy|earnings)\b/i],
];
const INTENT_WORDS = new Set(['biggest', 'important', 'developments', 'development', 'happened', 'happening', 'latest', 'currently',
  'available', 'apply', 'close', 'closing', 'month', 'week', 'today', 'tonight', 'yesterday', 'indian', 'india', 'kerala', 'founders',
  'founder', 'help', 'developers', 'developer', 'changed', 'since', 'announcement', 'which', 'what', 'free', 'can', 'new', 'are',
  'there', 'tell', 'me', 'show', 'any', 'list', 'give', 'top', 'major', 'key', 'news', 'stories', 'story', 'programmes', 'programs',
  'opportunities', 'opportunity', 'credits', 'technology', 'tech', 'this', 'that', 'these', 'those']);

export function parseIntent(question, now = new Date()) {
  const q = String(question || '').trim();
  let days = 14;
  if (/\btoday\b|\btonight\b|\bthis morning\b/i.test(q)) days = 1.5;
  else if (/\byesterday\b/i.test(q)) days = 2.5;
  else if (/\bthis week\b|\bpast week\b|\blast week\b|\b7 days\b/i.test(q)) days = 7;
  else if (/\bthis month\b|\bpast month\b|\b30 days\b/i.test(q)) days = 31;

  const regions = [];
  if (/\bindia(n|ns)?\b|\bkerala\b|\bbengaluru\b|\bbangalore\b|\bksum\b/i.test(q)) regions.push('india');

  const wantsOpportunities = OPPORTUNITY_WORDS.test(q);
  const wantsDeadlines = /\b(close|closing|deadline|deadlines|due)\b/i.test(q);
  const wantsTools = TOOL_WORDS.test(q) && !wantsOpportunities;
  const wantsPapers = PAPER_WORDS.test(q);
  const categories = CATEGORY_MAP.filter(([, rx]) => rx.test(q)).map(([c]) => c).slice(0, 2);
  const changeTracking = /\b(changed|change|since (its|the) announcement|history|paused|reopen)\b/i.test(q);

  const keywords = q
    .toLowerCase()
    .replace(/[^a-z0-9\s.+#-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOPWORDS.has(w) && !INTENT_WORDS.has(w));

  return {
    question: q,
    since: new Date(now.getTime() - days * 86400000),
    days,
    regions,
    categories,
    wantsOpportunities,
    wantsDeadlines,
    wantsTools,
    wantsPapers,
    changeTracking,
    keywords: [...new Set(keywords)].slice(0, 8),
  };
}

/**
 * @returns {Promise<Array<{n:number, type:string, id:string, title:string, href:string, sourceUrl:string|null, publisher:string, date:string|null, text:string, extra?:string}>>}
 */
export async function retrieve(sql, intent, { limit = 12 } = {}) {
  const tsquery = intent.keywords.length ? intent.keywords.join(' OR ') : null;
  const results = [];

  if (intent.wantsOpportunities) {
    const opps = await sql`
      select v.id, v.slug, v.name, v.organisation, v.status, v.summary, v.benefits, v.benefit_value_text, v.india_eligible,
             v.next_deadline_at, v.last_verified_at, v.official_url, v.status_note, v.geographic_eligibility,
             (select string_agg(h.to_status || ' (' || to_char(h.changed_at, 'YYYY-MM-DD') || '): ' || coalesce(h.reason, ''), ' | ' order by h.changed_at)
                from opportunity_status_history h where h.opportunity_id = v.id) as history
      from opportunity_view v
      where v.editorial_status = 'published'
        and (${intent.regions.includes('india')} = false or v.india_eligible <> 'no')
        and (${!intent.wantsDeadlines} or (v.next_deadline_at is not null and v.next_deadline_at <= now() + make_interval(days => ${Math.max(31, Math.ceil(intent.days))})))
        and (${tsquery}::text is null or v.search_tsv @@ websearch_to_tsquery('english', ${tsquery}) or ${!intent.keywords.length})
      order by case v.status when 'DEADLINE SOON' then 0 when 'OPEN' then 1 when 'LIMITED' then 2 when 'UPCOMING' then 3 else 4 end,
               v.next_deadline_at nulls last, v.benefit_value_usd desc nulls last
      limit 8`;
    let rows = opps;
    if (!rows.length && tsquery) {
      rows = await sql`
        select v.id, v.slug, v.name, v.organisation, v.status, v.summary, v.benefits, v.benefit_value_text, v.india_eligible,
               v.next_deadline_at, v.last_verified_at, v.official_url, v.status_note, v.geographic_eligibility, null as history
        from opportunity_view v where v.editorial_status = 'published'
        order by case v.status when 'DEADLINE SOON' then 0 when 'OPEN' then 1 when 'LIMITED' then 2 else 3 end limit 8`;
    }
    for (const o of rows) {
      results.push({
        type: 'opportunity',
        id: o.id,
        title: `${o.name} (${o.organisation})`,
        href: `/opportunities/${o.slug}`,
        sourceUrl: o.official_url,
        publisher: `${o.organisation} (official page)`,
        date: o.last_verified_at ? `verified ${new Date(o.last_verified_at).toISOString().slice(0, 10)}` : 'not yet verified',
        status: o.status,
        text: [o.summary, o.benefit_value_text && `Value: ${o.benefit_value_text}`].filter(Boolean).join(' '),
        extra: [
          `Status: ${o.status}${o.status_note ? ` (${o.status_note})` : ''}`,
          `India eligibility: ${o.india_eligible}`,
          o.geographic_eligibility && `Geography: ${o.geographic_eligibility}`,
          o.next_deadline_at && `Next deadline: ${new Date(o.next_deadline_at).toISOString()}`,
          intent.changeTracking && o.history && `Status history: ${o.history}`,
        ].filter(Boolean).join('. '),
      });
    }
  }

  if (intent.wantsTools || intent.wantsPapers) {
    const kinds = intent.wantsPapers && !intent.wantsTools ? ['paper'] : intent.wantsPapers ? ['paper', 'repo', 'model', 'product'] : ['repo', 'model', 'product'];
    const disc = await sql`
      select id, kind, title, url, description, license, maturity, metrics, first_seen_at
      from discoveries
      where status = 'published' and kind = any(${kinds}) and first_seen_at > ${intent.since}
        and (${tsquery}::text is null or search_tsv @@ websearch_to_tsquery('english', ${tsquery}))
      order by score desc limit 6`;
    for (const d of disc) {
      results.push({
        type: d.kind,
        id: d.id,
        title: d.title,
        href: `/tools?highlight=${d.id}`,
        sourceUrl: d.url,
        publisher: d.kind === 'paper' ? 'arXiv / Hugging Face Papers' : d.kind === 'repo' ? 'GitHub' : d.kind === 'model' ? 'Hugging Face' : 'Product launch',
        date: new Date(d.first_seen_at).toISOString().slice(0, 10),
        text: d.description || '',
        extra: [`Maturity: ${d.maturity}`, d.license && `Licence: ${d.license}`].filter(Boolean).join('. '),
      });
    }
  }

  const storyLimit = Math.max(4, limit - results.length);
  const stories = await sql`
    select s.id, s.slug, s.headline, s.dek, s.why_it_matters, s.category, s.regions, s.first_published_at,
           s.verification_status, s.publisher_count,
           (select ss.url from story_sources ss where ss.story_id = s.id order by ss.tier, ss.published_at limit 1) as source_url,
           (select string_agg(distinct ss.publisher, ', ') from story_sources ss where ss.story_id = s.id) as publishers
    from stories s
    where s.status = 'published'
      and s.first_published_at > ${intent.since}
      and (${intent.regions.length === 0} or s.regions && ${intent.regions}::text[])
      and (${intent.categories.length === 0} or s.category = any(${intent.categories}::text[]))
      and (${tsquery}::text is null or s.search_tsv @@ websearch_to_tsquery('english', ${tsquery}))
    order by (s.importance * power(0.5, extract(epoch from (now() - s.last_source_at)) / 3600.0 / 18))
      + case when ${tsquery}::text is not null then ts_rank(s.search_tsv, websearch_to_tsquery('english', coalesce(${tsquery}, ''))) * 20 else 0 end desc
    limit ${storyLimit}`;
  for (const s of stories) {
    results.push({
      type: 'story',
      id: s.id,
      title: s.headline,
      href: `/story/${s.slug}`,
      sourceUrl: s.source_url,
      publisher: s.publishers || 'Unknown publisher',
      date: new Date(s.first_published_at).toISOString(),
      text: [s.dek, s.why_it_matters].filter(Boolean).join(' '),
      extra: `Verification: ${s.verification_status}; publishers: ${s.publisher_count}`,
    });
  }

  return results.slice(0, limit).map((r, i) => ({ ...r, n: i + 1 }));
}
