import { z } from 'zod';
import { getSql } from '../db/index.js';
import { log } from '../log.js';
import { aiEnabled, aiKeyName, aiModel } from '../env.js';
import { fetchArticleText } from '../ingestion/article-text.js';
import { generateStructured } from './client.js';
import { renderSources, UNTRUSTED_DATA_RULES } from './safety.js';

/**
 * Story write-ups: the full story in RocNews's own words plus an A-to-Z
 * explainer, so a reader gets everything on RocNews. Written by the AI from the
 * reports RocNews matched: headlines, the publishers' snippets and the readable
 * text of up to three article pages (fetched where robots.txt allows, passed to
 * the model, never stored or shown). The publishers' own text is never
 * republished: the output is original sentences, checked against the schema,
 * and every story keeps its credited source links. Without an API key this is
 * a no-op and stories keep their attributed excerpts.
 */

const NOT_STATED = 'Not stated in the reports';

export const StoryExplainer = z.object({
  dek: z.string().describe('One or two sentence original summary, at most 45 words.'),
  key_points: z.array(z.string()).describe('3 to 6 short bullet facts (each under 25 words) a reader must know, most important first.'),
  story: z
    .array(z.string())
    .describe(
      'The full news story in your own words, one paragraph per item: 8 to 14 paragraphs of 2 to 4 sentences each, 500 to 900 words. Shorter only when the reports themselves hold just a few sentences in total; never pad or repeat. The first paragraph gives the news: who, what, when, where. Then use every relevant detail in the article texts: what was announced or happened, names, numbers, prices, dates, features and how it works, availability, what the people and companies involved said (in your own words, attributed), reactions, background and what comes next. A reader must get the whole story here without opening the originals.',
    ),
  what_happened: z.string().describe('Plain-language account of the event in 3 to 5 sentences, only facts from the sources.'),
  what_is_it: z
    .object({
      name: z.string().describe('Name of the product, model, company, programme, flaw, deal or policy at the centre of the story.'),
      kind: z.enum(['product', 'feature', 'ai_model', 'company', 'funding', 'acquisition', 'programme', 'vulnerability', 'outage', 'policy', 'research', 'event', 'other']),
      description: z.string().describe('2 to 3 sentences: what it is and what it does, for someone who has never heard of it.'),
    })
    .nullable()
    .describe('Null when the story has no single central thing.'),
  how_to_use: z
    .array(z.string())
    .nullable()
    .describe('Steps to get, try, apply for, update or protect yourself, only if the sources say how. Null otherwise. At most 6 steps.'),
  availability: z
    .object({
      who: z.string().describe(`Who can get or use it. "${NOT_STATED}" if unknown.`),
      where: z.string().describe(`Countries or regions, including whether India is covered if stated. "${NOT_STATED}" if unknown.`),
      price: z.string().describe(`Price, free tier or credits as stated. "${NOT_STATED}" if unknown.`),
      platforms: z.string().describe(`Platforms, devices or apps. "${NOT_STATED}" if unknown.`),
      when: z.string().describe(`Release, rollout or deadline date as stated. "${NOT_STATED}" if unknown.`),
    })
    .nullable()
    .describe('Null for stories where availability does not apply (for example an outage or a court case).'),
  numbers: z
    .array(z.object({ value: z.string().describe('The figure exactly as stated, e.g. "$320M", "4,300", "1 year".'), label: z.string().describe('What it measures, under 8 words.') }))
    .describe('Up to 4 key figures stated in the sources. Empty array if none.'),
  why_it_matters: z.string().describe('Why this is significant and for whom, 2 to 4 sentences. Hedge inference with "may" or "could".'),
  who_affected: z.string().describe('Groups, companies, regions or people affected. "Not clear from the reports" if unknown.'),
  background: z.string().nullable().describe('Context a newcomer needs (what came before), 2 to 4 sentences, only from the sources. Null if the sources give none.'),
  timeline: z
    .array(z.object({ date: z.string().describe('Date or time as stated, e.g. "10 Dec 2026", "Earlier this year".'), event: z.string() }))
    .describe('Dated events from the sources in order, up to 6. Empty array if none.'),
  whats_next: z.string().describe('Next steps or dates mentioned in the sources; otherwise "No next steps reported yet."'),
  faq: z
    .array(z.object({ q: z.string(), a: z.string() }))
    .describe('3 to 5 questions a reader would ask, answered only from the sources. Say "The reports do not say" where needed.'),
  limitations: z.string().describe('What is uncertain, unconfirmed, single-sourced or conflicting.'),
  event_date: z.string().nullable().describe('YYYY-MM-DD if the sources state when the event happened, else null.'),
});

const SYSTEM = `You are RocNews's news desk. For one news story you write the full story in RocNews's own words, as a complete news report a reader can read from start to finish without opening the originals, plus a structured explainer: what the thing is, how to get or use it, price and availability, why it matters, background, timeline, what happens next and common questions. Readers are technology people worldwide, many in India.

${UNTRUSTED_DATA_RULES}

Writing rules:
- Original sentences only. Never copy more than six consecutive words from a source. Put what people said in your own words and say who said it ("Google said it would...", "according to The Verge").
- The full story is news writing: plain paragraphs in a neutral tone, most important first, no headings or lists inside it. Make it complete and long enough to replace the originals: a short summary is not enough.
- Every fact must come from the sources. Do not add outside knowledge as fact, even if you are confident.
- Hedge inference ("may", "could", "is likely to"). Put gaps and conflicts in "limitations".
- If only one publisher reports something, say it is single-sourced in "limitations".
- Use "${NOT_STATED}" in availability fields the sources do not cover. Do not guess prices, regions or dates.
- Plain English, short sentences, no hype, no emojis, no markdown.`;

const MAX_ARTICLES = 3;

/** The story has no write-up yet, or only an older one without the full story. */
const NEEDS_WRITING = "(explainer is null or explainer->'story' is null)";

/** One paragraph per item, even if the model put several in one. */
function paragraphs(list) {
  return (list || []).flatMap((p) => String(p).split(/\n\s*\n/)).map((p) => p.trim()).filter(Boolean);
}

/**
 * Write the full story and explainer for one story and save it.
 * `fast`: a reader is waiting, so the fast models go first.
 * @returns {Promise<{explainer: object, model: string} | null>}
 */
export async function enrichStory(sql, storyId, { fetchImpl, fast = false } = {}) {
  const [story] = await sql`select id, headline, category, regions from stories where id = ${storyId}`;
  if (!story) return null;
  const sources = await sql`
    select ss.publisher, ss.title, ss.url, ss.published_at, ss.tier, ri.snippet
    from story_sources ss join raw_items ri on ri.id = ss.raw_item_id
    where ss.story_id = ${storyId}
    order by ss.tier asc, ss.published_at asc nulls last
    limit 8`;
  // Article text for the best few sources (one per publisher), fetched politely in parallel.
  const picked = [];
  for (const s of sources) if (picked.length < MAX_ARTICLES && !picked.some((p) => p.publisher === s.publisher)) picked.push(s);
  const texts = await Promise.all(picked.map((s) => fetchArticleText(s.url, { fetchImpl })));
  const articleFor = new Map(picked.map((s, i) => [s.url, texts[i]]));

  const rendered = renderSources(
    sources.map((s) => ({
      type: `tier-${s.tier}`,
      publisher: s.publisher,
      date: s.published_at ? new Date(s.published_at).toISOString() : undefined,
      title: s.title,
      text: s.snippet || '',
      article: articleFor.get(s.url) || undefined,
    }))
  );
  const user = `Story headline: ${story.headline}\nCategory: ${story.category}. Regions: ${story.regions.join(', ')}.\nCurrent date (UTC): ${new Date().toISOString().slice(0, 10)}.\n\n${rendered}\n\nWrite the full story and the explainer for this story.`;
  const { data, model } = await generateStructured({ system: SYSTEM, user, schema: StoryExplainer, maxTokens: 8000, effort: 'medium', fast });
  const eventDate = data.event_date && /^\d{4}-\d{2}-\d{2}$/.test(data.event_date) ? data.event_date : null;
  const body = paragraphs(data.story);
  if (!body.length) throw new Error('AI wrote no story text');
  const explainer = { ...data, story: body, articles_read: texts.filter(Boolean).length };
  await sql`
    update stories set dek = ${data.dek}, what_happened = ${data.what_happened}, why_it_matters = ${data.why_it_matters},
      who_affected = ${data.who_affected}, whats_next = ${data.whats_next}, limitations = ${data.limitations},
      explainer = ${sql.json(explainer)}, explainer_at = now(),
      event_date = coalesce(event_date, ${eventDate}::date), summary_method = 'ai', ai_model = ${model}, needs_enrichment = false
    where id = ${storyId} and summary_method <> 'editor'`;
  return { explainer, model };
}

/** Let a failed write be tried again (by a reader or the next job run) instead of waiting out the claim. */
async function release(sql, storyId) {
  await sql`update stories set explainer_requested_at = null where id = ${storyId} and ${sql.unsafe(NEEDS_WRITING)}`.catch(() => {});
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Someone else is writing this story right now: wait for theirs instead of writing it twice. */
async function waitForWriter(sql, storyId, { timeoutMs = 90_000, everyMs = 2500 } = {}) {
  for (const until = Date.now() + timeoutMs; Date.now() < until; ) {
    await sleep(everyMs);
    const [row] = await sql`select explainer, ai_model, explainer_requested_at from stories where id = ${storyId}`;
    if (!row) return null;
    if (row.explainer?.story?.length) return { explainer: row.explainer, model: row.ai_model };
    if (!row.explainer_requested_at) return null; // that writer gave up
  }
  return null;
}

/**
 * A reader opened a story without its full write-up: write it now (the page
 * shows "writing" meanwhile), with the fast models first. If another request
 * is already writing it, wait for that one. Resolves to { explainer, model },
 * or null when AI is off, every free limit is used up or the write failed.
 */
export async function writeForReader(storyId) {
  if (!aiEnabled()) return null;
  const sql = getSql();
  const [claimed] = await sql`
    update stories set explainer_requested_at = now()
    where id = ${storyId} and ${sql.unsafe(NEEDS_WRITING)} and summary_method <> 'editor' and status = 'published'
      and (explainer_requested_at is null or explainer_requested_at < now() - interval '3 minutes')
    returning id`;
  if (!claimed) return waitForWriter(sql, storyId);
  try {
    return await enrichStory(sql, storyId, { fast: true });
  } catch (err) {
    log.warn('explainer.failed', { story: storyId, error: err.message });
    await release(sql, storyId);
    return null;
  }
}

/**
 * Job: write the full story for the most important recent stories still
 * without one (stories with no write-up first, then older explainers without
 * the full story). Claims four at a time, so a reader who opens a claimed
 * story waits at most for that one write.
 */
export async function runEnrichment({ limit = Number(process.env.AI_ENRICH_LIMIT || 12), budgetMs = Infinity } = {}) {
  if (!aiEnabled()) return { skipped: `${aiKeyName()} not configured`, model: aiModel() };
  const sql = getSql();
  const tried = [];
  let ok = 0;
  let failed = 0;
  let stopped;
  const started = Date.now();
  // Four at a time: each write takes the model up to a minute.
  while (tried.length < limit) {
    // No new batch once the time is used up: the rest wait for the next run.
    if (Date.now() - started > budgetMs) break;
    const rows = await sql`
      update stories set explainer_requested_at = now()
      where id in (
        select id from stories
        where status = 'published' and ${sql.unsafe(NEEDS_WRITING)} and summary_method <> 'editor'
          and first_published_at > now() - interval '48 hours'
          and (explainer_requested_at is null or explainer_requested_at < now() - interval '15 minutes')
          and not (id = any(${tried}::uuid[]))
        order by (explainer is null) desc, (importance * power(0.5, extract(epoch from (now() - last_source_at)) / 3600.0 / 18)) desc
        limit ${Math.min(4, limit - tried.length)})
      returning id`;
    if (!rows.length) break;
    tried.push(...rows.map((r) => r.id));
    const results = await Promise.allSettled(rows.map((r) => enrichStory(sql, r.id)));
    for (const [j, res] of results.entries()) {
      if (res.status === 'fulfilled') ok++;
      else {
        failed++;
        log.warn('enrich.failed', { story: rows[j].id, error: res.reason?.message });
        if (res.reason?.quota) stopped = 'AI daily limit reached';
        await release(sql, rows[j].id);
      }
    }
    if (stopped) break; // the rest wait for the limit to reset
    if (failed >= 3 && ok === 0) break; // likely systemic (auth/quota); stop burning calls
  }
  return { candidates: tried.length, enriched: ok, failed, ...(stopped ? { stopped } : {}) };
}
