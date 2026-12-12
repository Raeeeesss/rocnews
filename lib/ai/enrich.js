import { z } from 'zod';
import { getSql } from '../db/index.js';
import { log } from '../log.js';
import { aiEnabled, aiKeyName, aiModel } from '../env.js';
import { fetchArticleText } from '../ingestion/article-text.js';
import { generateStructured } from './client.js';
import { renderSources, UNTRUSTED_DATA_RULES } from './safety.js';

/**
 * Story explainers: RocNews's own A-to-Z write-up of a story, so a reader gets
 * everything on RocNews and opens the original only for more. Written by the
 * AI from the reports RocNews matched: headlines, the publishers' snippets and
 * the readable text of up to three article pages (fetched where robots.txt
 * allows, passed to the model, never stored or shown). Output is original
 * text, checked against the schema. Without an API key this is a no-op and
 * stories keep their attributed excerpts.
 */

const NOT_STATED = 'Not stated in the reports';

export const StoryExplainer = z.object({
  dek: z.string().describe('One or two sentence original summary, at most 45 words.'),
  key_points: z.array(z.string()).describe('3 to 6 short bullet facts (each under 25 words) a reader must know, most important first.'),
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

const SYSTEM = `You are RocNews's explainer desk. For one news story you write a complete, structured explanation so a reader understands everything without leaving RocNews: what happened, what the thing is, how to get or use it, price and availability, why it matters, background, timeline, what happens next and common questions. Readers are technology people worldwide, many in India.

${UNTRUSTED_DATA_RULES}

Writing rules:
- Original sentences only. Never copy more than six consecutive words from a source.
- Every fact must come from the sources. Do not add outside knowledge as fact, even if you are confident.
- Hedge inference ("may", "could", "is likely to"). Put gaps and conflicts in "limitations".
- If only one publisher reports something, say it is single-sourced in "limitations".
- Use "${NOT_STATED}" in availability fields the sources do not cover. Do not guess prices, regions or dates.
- Plain English, short sentences, no hype, no emojis, no markdown.`;

const MAX_ARTICLES = 3;

export async function enrichStory(sql, storyId, { fetchImpl } = {}) {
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
  const user = `Story headline: ${story.headline}\nCategory: ${story.category}. Regions: ${story.regions.join(', ')}.\nCurrent date (UTC): ${new Date().toISOString().slice(0, 10)}.\n\n${rendered}\n\nWrite the explainer for this story.`;
  const { data, model } = await generateStructured({ system: SYSTEM, user, schema: StoryExplainer, maxTokens: 8000, effort: 'medium' });
  const eventDate = data.event_date && /^\d{4}-\d{2}-\d{2}$/.test(data.event_date) ? data.event_date : null;
  const explainer = { ...data, articles_read: texts.filter(Boolean).length };
  await sql`
    update stories set dek = ${data.dek}, what_happened = ${data.what_happened}, why_it_matters = ${data.why_it_matters},
      who_affected = ${data.who_affected}, whats_next = ${data.whats_next}, limitations = ${data.limitations},
      explainer = ${sql.json(explainer)}, explainer_at = now(),
      event_date = coalesce(event_date, ${eventDate}::date), summary_method = 'ai', ai_model = ${model}, needs_enrichment = false
    where id = ${storyId} and summary_method <> 'editor'`;
  return explainer;
}

/**
 * A reader opened a story that has no explainer yet: write one now (once).
 * Returns false when AI is off or someone else already asked in the last 15 minutes.
 */
export async function requestExplainer(storyId) {
  if (!aiEnabled()) return false;
  const sql = getSql();
  const [claimed] = await sql`
    update stories set explainer_requested_at = now()
    where id = ${storyId} and explainer is null and summary_method <> 'editor' and status = 'published'
      and (explainer_requested_at is null or explainer_requested_at < now() - interval '15 minutes')
    returning id`;
  if (!claimed) return false;
  try {
    await enrichStory(sql, storyId);
    return true;
  } catch (err) {
    log.warn('explainer.failed', { story: storyId, error: err.message });
    return false;
  }
}

/** Job: write explainers for the most important recent stories still without one. */
export async function runEnrichment({ limit = Number(process.env.AI_ENRICH_LIMIT || 12) } = {}) {
  if (!aiEnabled()) return { skipped: `${aiKeyName()} not configured`, model: aiModel() };
  const sql = getSql();
  const rows = await sql`
    update stories set explainer_requested_at = now()
    where id in (
      select id from stories
      where status = 'published' and explainer is null and summary_method <> 'editor'
        and first_published_at > now() - interval '48 hours'
        and (explainer_requested_at is null or explainer_requested_at < now() - interval '15 minutes')
      order by (importance * power(0.5, extract(epoch from (now() - last_source_at)) / 3600.0 / 18)) desc
      limit ${limit})
    returning id`;
  let ok = 0;
  let failed = 0;
  let stopped;
  // Four at a time: each explainer takes the model up to a minute.
  for (let i = 0; i < rows.length; i += 4) {
    const results = await Promise.allSettled(rows.slice(i, i + 4).map((r) => enrichStory(sql, r.id)));
    for (const [j, res] of results.entries()) {
      if (res.status === 'fulfilled') ok++;
      else {
        failed++;
        log.warn('enrich.failed', { story: rows[i + j].id, error: res.reason?.message });
        if (res.reason?.quota) stopped = 'AI daily limit reached';
      }
    }
    if (stopped) break; // the rest wait for the limit to reset (they are picked again after 15 minutes)
    if (failed >= 3 && ok === 0) break; // likely systemic (auth/quota); stop burning calls
  }
  return { candidates: rows.length, enriched: ok, failed, ...(stopped ? { stopped } : {}) };
}
