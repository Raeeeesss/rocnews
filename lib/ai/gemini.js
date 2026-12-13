import { z } from 'zod';
import { geminiModels } from '../env.js';
import { log } from '../log.js';

/**
 * Google Gemini API (generateContent, REST). Same contract as the Claude path
 * in client.js: a system prompt, one user message and a zod schema in; the
 * validated object out. JSON output is constrained by the schema on Google's
 * side and checked again here with zod, so a malformed answer is never saved.
 *
 * - Models: GEMINI_MODEL, one or a comma-separated list; by default the free
 *   models in lib/env.js (best first, or fast first when a reader is waiting).
 *   Google's free daily limit is per model, so when one is used up the next
 *   is tried.
 * - Key: GEMINI_API_KEY, sent in the x-goog-api-key header (never in the URL,
 *   so it cannot leak into logs).
 * - Retries short rate limits and server errors twice, waiting as Google asks.
 * - When a model's daily limit is used up (Google asks to wait hours), that
 *   model is skipped until Google's reset time instead of retried, so a job or
 *   a reader's page never waits on a call that cannot succeed.
 */

const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models';
const TIMEOUT_MS = 180_000;
const MAX_WAIT_MS = 20_000;
const RETRIES = 2;

export class GeminiError extends Error {
  constructor(status, message, { quota = false } = {}) {
    super(`Gemini API ${status}: ${message}`);
    this.name = 'GeminiError';
    this.status = status;
    /** True when a limit is used up for hours: callers should stop for now. */
    this.quota = quota;
  }
}

// Model → until when this server should not call it (daily limit used up).
const pausedUntil = new Map();
/** Tests only. */
export function resetGeminiPause() {
  pausedUntil.clear();
}

/**
 * Zod's JSON Schema in the form Gemini accepts: nullable fields as type arrays
 * (["object","null"]) instead of anyOf, no $schema, and no ±2^53 integer bounds.
 */
export function toGeminiSchema(node) {
  if (Array.isArray(node)) return node.map(toGeminiSchema);
  if (!node || typeof node !== 'object') return node;
  const { $schema: _ignored, ...rest } = node;
  if (Array.isArray(rest.anyOf) && rest.anyOf.length === 2) {
    const real = rest.anyOf.filter((s) => s?.type !== 'null');
    if (real.length === 1 && typeof real[0].type === 'string') {
      const { anyOf: _union, ...outer } = rest;
      return toGeminiSchema({ ...real[0], ...outer, type: [real[0].type, 'null'] });
    }
  }
  const out = {};
  for (const [key, value] of Object.entries(rest)) {
    if ((key === 'minimum' || key === 'maximum') && typeof value === 'number' && Math.abs(value) >= Number.MAX_SAFE_INTEGER) continue;
    out[key] = toGeminiSchema(value);
  }
  return out;
}

/** Gemini 3 and later take a thinking level; earlier models reject the field. */
export function thinkingLevel(model, effort) {
  const generation = Number(/^gemini-(\d+)/.exec(model)?.[1]);
  if (!(generation >= 3)) return undefined;
  return { low: 'LOW', medium: 'MEDIUM', high: 'HIGH' }[effort];
}

/** How long Google asks us to wait (RetryInfo.retryDelay, e.g. "7s"), else a short backoff. */
function retryAfterMs(body, attempt) {
  const delay = body?.error?.details?.find((d) => typeof d?.retryDelay === 'string')?.retryDelay;
  const seconds = delay ? parseFloat(delay) : NaN;
  return Number.isFinite(seconds) ? seconds * 1000 : 2000 * 2 ** attempt;
}

async function post(model, apiKey, payload, fetchImpl, sleep) {
  const url = `${ENDPOINT}/${encodeURIComponent(model)}:generateContent`;
  for (let attempt = 0; ; attempt++) {
    let res;
    try {
      res = await fetchImpl(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (err) {
      log.error('ai.request_failed', { provider: 'gemini', error: err });
      throw err;
    }
    if (res.ok) return res.json();
    const body = await res.json().catch(() => null);
    const message = String(body?.error?.message || res.statusText || 'request failed').slice(0, 300);
    const wait = retryAfterMs(body, attempt);
    if (res.status === 429 && wait > MAX_WAIT_MS) {
      pausedUntil.set(model, Date.now() + wait);
      log.warn('ai.quota_exhausted', { provider: 'gemini', model, resumes_at: new Date(Date.now() + wait).toISOString(), error: message });
      throw new GeminiError(429, message, { quota: true });
    }
    if ([429, 500, 503].includes(res.status) && attempt < RETRIES) {
      await sleep(wait);
      continue;
    }
    if (res.status === 429) log.warn('ai.rate_limited', { provider: 'gemini', model, error: message });
    else if (res.status === 401 || res.status === 403) log.error('ai.auth_failed', { provider: 'gemini', model, status: res.status, error: message });
    else log.error('ai.api_error', { provider: 'gemini', model, status: res.status, error: message });
    throw new GeminiError(res.status, message);
  }
}

/**
 * @template T
 * @param {{system:string, user:string, schema:import('zod').ZodType<T>, maxTokens?:number, effort?:'low'|'medium'|'high', fast?:boolean, fetchImpl?:typeof fetch, sleep?:(ms:number)=>Promise<void>}} p
 * @returns {Promise<{data:T, model:string, usage:object}>}
 */
export async function generateWithGemini({ system, user, schema, maxTokens = 4000, effort = 'medium', fast = false, fetchImpl = fetch, sleep = (ms) => new Promise((r) => setTimeout(r, ms)) }) {
  const models = geminiModels({ fast });
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error('GEMINI_API_KEY is not set');
  const responseJsonSchema = toGeminiSchema(z.toJSONSchema(schema));
  const payloadFor = (model) => {
    const level = thinkingLevel(model, effort);
    return {
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: 'user', parts: [{ text: user }] }],
      generationConfig: {
        // Thinking counts toward the output limit, so leave room for it.
        maxOutputTokens: Math.max(maxTokens * 4, 16_384),
        responseMimeType: 'application/json',
        responseJsonSchema,
        ...(level ? { thinkingConfig: { thinkingLevel: level } } : {}),
      },
    };
  };

  let json;
  let model;
  for (const candidate of models) {
    if (Date.now() < (pausedUntil.get(candidate) || 0)) continue;
    try {
      json = await post(candidate, apiKey, payloadFor(candidate), fetchImpl, sleep);
      model = candidate;
      break;
    } catch (err) {
      if (err instanceof GeminiError && (err.quota || err.status === 404)) continue; // used up today, or not offered: next model
      throw err;
    }
  }
  if (!json) {
    const resumes = Math.min(...models.map((m) => pausedUntil.get(m) || Infinity));
    const when = Number.isFinite(resumes) ? `; resumes at ${new Date(resumes).toISOString()}` : '';
    throw new GeminiError(429, `daily limit used up on every Gemini model${when}`, { quota: true });
  }

  const blocked = json.promptFeedback?.blockReason;
  if (blocked) throw new Error(`Model declined the request (${blocked})`);
  const candidate = json.candidates?.[0];
  if (!candidate) throw new Error('AI returned no answer');
  if (candidate.finishReason === 'MAX_TOKENS') throw new Error('AI response truncated (max_tokens)');
  if (candidate.finishReason && candidate.finishReason !== 'STOP') throw new Error(`Model declined the request (${candidate.finishReason})`);

  const text = (candidate.content?.parts || [])
    .filter((p) => !p.thought && typeof p.text === 'string')
    .map((p) => p.text)
    .join('')
    .trim()
    .replace(/^```(?:json)?\s*|\s*```$/g, '');
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('AI response was not valid JSON');
  }
  const checked = schema.safeParse(parsed);
  if (!checked.success) throw new Error('AI response did not match the expected schema');
  return { data: checked.data, model: json.modelVersion || model, usage: json.usageMetadata || {} };
}
