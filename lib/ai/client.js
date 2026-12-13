import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { aiEnabled, aiModel, aiProvider } from '../env.js';
import { log } from '../log.js';
import { generateWithGemini } from './gemini.js';

/**
 * AI entry point used by every AI feature. AI is OPTIONAL: callers must check
 * `aiEnabled()` and fall back to deterministic behaviour. The provider is
 * Google Gemini (GEMINI_API_KEY, see gemini.js) or Anthropic Claude
 * (ANTHROPIC_API_KEY); AI_PROVIDER picks one when both keys are set.
 *
 * Claude path:
 * - Model: ANTHROPIC_MODEL (default claude-opus-5-5).
 * - Structured outputs via zod schemas (validated by the SDK).
 * - Server-side refusal fallback enabled (`fallbacks: "default"`).
 * - Stable system prompts are cached (cache_control) to cut repeat cost.
 */

let client;
function getClient() {
  if (!client) client = new Anthropic({ maxRetries: 2, timeout: 120_000 });
  return client;
}

export class AIUnavailableError extends Error {
  constructor(message = 'AI is not configured') {
    super(message);
    this.name = 'AIUnavailableError';
  }
}

/**
 * @template T
 * @param {{system:string, user:string, schema:import('zod').ZodType<T>, maxTokens?:number, effort?:'low'|'medium'|'high', fast?:boolean}} params
 *   fast: a reader is waiting, so Gemini tries its fast models first (Claude ignores it).
 * @returns {Promise<{data:T, model:string, usage:object}>}
 */
export async function generateStructured(params) {
  if (!aiEnabled()) throw new AIUnavailableError();
  return aiProvider() === 'gemini' ? generateWithGemini(params) : generateWithClaude(params);
}

async function generateWithClaude({ system, user, schema, maxTokens = 4000, effort = 'medium' }) {
  const anthropic = getClient();
  let response;
  try {
    response = await anthropic.beta.messages.parse({
      model: aiModel(),
      max_tokens: maxTokens,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      thinking: { type: 'adaptive' },
      output_config: { effort, format: betaZodOutputFormat(schema) },
      system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }],
      messages: [{ role: 'user', content: user }],
    });
  } catch (err) {
    if (err instanceof Anthropic.RateLimitError) log.warn('ai.rate_limited', { error: err.message });
    else if (err instanceof Anthropic.AuthenticationError) log.error('ai.auth_failed', { error: err.message });
    else if (err instanceof Anthropic.APIError) log.error('ai.api_error', { status: err.status, error: err.message });
    else log.error('ai.request_failed', { error: err });
    throw err;
  }
  if (response.stop_reason === 'refusal') {
    throw new Error(`Model declined the request${response.stop_details?.category ? ` (${response.stop_details.category})` : ''}`);
  }
  if (response.stop_reason === 'max_tokens') throw new Error('AI response truncated (max_tokens)');
  if (!response.parsed_output) throw new Error('AI response did not match the expected schema');
  return { data: response.parsed_output, model: response.model, usage: response.usage };
}

export { aiEnabled };
