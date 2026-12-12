import { z } from 'zod';
import { aiEnabled } from '../env.js';
import { generateStructured } from './client.js';
import { renderSources, UNTRUSTED_DATA_RULES, validateCitations } from './safety.js';
import { parseIntent, retrieve } from '../ask/retrieve.js';
import { log } from '../log.js';

export const AskAnswer = z.object({
  answer_summary: z.string().describe('2-4 sentence direct answer grounded in the sources. No citations inline.'),
  facts: z.array(z.object({
    statement: z.string(),
    citations: z.array(z.number().int()).describe('Source ids that directly support this statement.'),
  })).describe('Verifiable facts stated by the sources.'),
  inferences: z.array(z.object({
    statement: z.string(),
    citations: z.array(z.number().int()),
  })).describe('Reasonable conclusions drawn from the sources. Clearly not stated outright.'),
  uncertainties: z.array(z.string()).describe('Conflicts, single-source claims, unverified or stale information.'),
  missing_data: z.array(z.string()).describe('What the question asks that the sources do not answer.'),
});

const SYSTEM = `You are Ask RocNews, the research assistant of RocNews ("Know What Matters. Before You Miss It.").
You answer ONLY from the RocNews sources provided in each request: stories, verified opportunities, tools and papers.

${UNTRUSTED_DATA_RULES}

Answer rules:
- Every fact must cite one or more source ids that directly support it. If no source supports a claim, do not make it.
- Put conclusions that go beyond what sources literally say under "inferences".
- Opportunity eligibility: only state eligibility (including India eligibility) exactly as the source states it. If unknown, say it is not stated.
- Respect opportunity status: never describe a CLOSED, PAUSED or FULL programme as open.
- If the sources do not answer the question, say so in missing_data and keep the summary honest.
- Plain English. No markdown.`;

/**
 * Ask RocNews. Always returns retrieved items with citations; adds an AI
 * synthesis only when an AI key (GEMINI_API_KEY or ANTHROPIC_API_KEY) is configured.
 */
export async function askRocNews(sql, question) {
  const intent = parseIntent(question);
  const sources = await retrieve(sql, intent, { limit: 12 });
  const base = { question, intent: { days: intent.days, regions: intent.regions, categories: intent.categories }, sources, retrievedAt: new Date().toISOString() };

  if (!sources.length) {
    return { ...base, mode: 'empty', answer: null };
  }
  if (!aiEnabled()) {
    return { ...base, mode: 'retrieval', answer: null };
  }

  const user = `Current date (UTC): ${new Date().toISOString().slice(0, 10)}.\n\n<sources>\n${renderSources(
    sources.map((s) => ({ type: s.type, publisher: s.publisher, date: s.date, title: s.title, text: s.text, extra: s.extra }))
  )}\n</sources>\n\nQuestion (from a RocNews reader): ${question.slice(0, 500)}`;

  try {
    const { data, model } = await generateStructured({ system: SYSTEM, user, schema: AskAnswer, maxTokens: 4000, effort: 'medium' });
    const n = sources.length;
    const facts = data.facts
      .map((f) => ({ statement: f.statement, citations: validateCitations(f.citations, n) }))
      .filter((f) => f.citations.length > 0); // uncited "facts" are dropped
    const inferences = data.inferences.map((f) => ({ statement: f.statement, citations: validateCitations(f.citations, n) }));
    return {
      ...base,
      mode: 'ai',
      model,
      answer: { summary: data.answer_summary, facts, inferences, uncertainties: data.uncertainties, missing: data.missing_data },
    };
  } catch (err) {
    log.warn('ask.ai_failed', { error: err.message });
    return { ...base, mode: 'retrieval', answer: null, aiError: 'AI synthesis is temporarily unavailable; showing retrieved sources.' };
  }
}
