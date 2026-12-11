import { z } from 'zod';
import { getSql } from '../db/index.js';
import { log } from '../log.js';
import { aiEnabled, aiModel } from '../env.js';
import { generateStructured } from './client.js';
import { renderSources, UNTRUSTED_DATA_RULES } from './safety.js';

/**
 * Story enrichment: original multi-source synthesis (what happened / why it
 * matters / who is affected / what next / limitations). Inputs are only
 * headlines + short publisher snippets; RocNews never sends or stores full
 * articles. Without an API key this job is a no-op and stories keep their
 * clearly labelled publisher excerpt.
 */

export const StorySynthesis = z.object({
  dek: z.string().describe('One or two sentence original summary, max 45 words. Not copied from any source.'),
  what_happened: z.string().describe('Plain-language account of the event, 2-3 sentences, using only facts in the sources.'),
  why_it_matters: z.string().describe('Why this is significant and for whom. Label inference with words like "may" or "could".'),
  who_affected: z.string().describe('Groups, companies, regions or people affected. "Not clear from available reporting" if unknown.'),
  whats_next: z.string().describe('Next steps or dates mentioned in sources; otherwise "No next steps reported yet."'),
  limitations: z.string().describe('What is uncertain, unconfirmed, single-sourced or conflicting.'),
  event_date: z.string().nullable().describe('YYYY-MM-DD if the sources state when the event happened, else null.'),
});

const SYSTEM = `You are RocNews's editorial synthesis engine. You write short, neutral, original explanations of news events for a global audience (with many readers in India).

${UNTRUSTED_DATA_RULES}

Writing rules:
- Write original sentences. Do not copy phrases of more than six words from any source.
- Distinguish fact from inference: facts come from sources; inference must be hedged ("may", "could", "is likely to").
- If only one publisher reports something, say it is reported by a single source in "limitations".
- Prefer concrete specifics (who, what, where, when) that appear in sources. Never add outside knowledge as fact.
- Plain English, no hype, no emojis, no markdown.`;

export async function enrichStory(sql, storyId) {
  const [story] = await sql`select id, headline, category, regions from stories where id = ${storyId}`;
  if (!story) return null;
  const sources = await sql`
    select ss.publisher, ss.title, ss.published_at, ss.tier, ri.snippet
    from story_sources ss join raw_items ri on ri.id = ss.raw_item_id
    where ss.story_id = ${storyId}
    order by ss.tier asc, ss.published_at asc nulls last
    limit 8`;
  const rendered = renderSources(
    sources.map((s) => ({
      type: `tier-${s.tier}`,
      publisher: s.publisher,
      date: s.published_at ? new Date(s.published_at).toISOString() : undefined,
      title: s.title,
      text: s.snippet || '',
    }))
  );
  const user = `Story category: ${story.category}. Regions: ${story.regions.join(', ')}.\nCurrent date (UTC): ${new Date().toISOString().slice(0, 10)}.\n\n${rendered}\n\nWrite the synthesis for this story.`;
  const { data, model } = await generateStructured({ system: SYSTEM, user, schema: StorySynthesis, maxTokens: 3000, effort: 'medium' });
  const eventDate = data.event_date && /^\d{4}-\d{2}-\d{2}$/.test(data.event_date) ? data.event_date : null;
  await sql`
    update stories set dek = ${data.dek}, what_happened = ${data.what_happened}, why_it_matters = ${data.why_it_matters},
      who_affected = ${data.who_affected}, whats_next = ${data.whats_next}, limitations = ${data.limitations},
      event_date = coalesce(event_date, ${eventDate}::date), summary_method = 'ai', ai_model = ${model}, needs_enrichment = false
    where id = ${storyId} and summary_method <> 'editor'`;
  return data;
}

/** Job: enrich the most important stories still lacking synthesis. */
export async function runEnrichment({ limit = Number(process.env.AI_ENRICH_LIMIT || 20) } = {}) {
  if (!aiEnabled()) return { skipped: 'ANTHROPIC_API_KEY not configured', model: aiModel() };
  const sql = getSql();
  const rows = await sql`
    select id from stories
    where status = 'published' and needs_enrichment and summary_method <> 'editor'
      and first_published_at > now() - interval '48 hours'
    order by (importance * power(0.5, extract(epoch from (now() - last_source_at)) / 3600.0 / 18)) desc
    limit ${limit}`;
  let ok = 0;
  let failed = 0;
  for (const r of rows) {
    try {
      await enrichStory(sql, r.id);
      ok++;
    } catch (err) {
      failed++;
      log.warn('enrich.failed', { story: r.id, error: err.message });
      if (failed >= 3 && ok === 0) break; // likely systemic (auth/quota); stop burning calls
    }
  }
  return { candidates: rows.length, enriched: ok, failed };
}
