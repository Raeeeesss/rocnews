import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { generateWithGemini, resetGeminiPause, thinkingLevel, toGeminiSchema } from '../../lib/ai/gemini.js';
import { aiEnabled, aiKeyName, aiModel, aiProvider, geminiModels } from '../../lib/env.js';
import { StoryExplainer } from '../../lib/ai/enrich.js';
import { AskAnswer } from '../../lib/ai/ask.js';

const Small = z.object({ title: z.string(), note: z.string().nullable(), n: z.number().int() });

function reply(body, status = 200) {
  return { ok: status >= 200 && status < 300, status, statusText: 'x', json: async () => body };
}
const answer = (obj, extra = {}) =>
  reply({
    candidates: [{ content: { parts: [{ text: 'thinking out loud', thought: true }, { text: JSON.stringify(obj) }] }, finishReason: 'STOP', ...extra }],
    modelVersion: 'gemini-4-hydrogen-001',
    usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 5 },
  });

describe('Gemini provider choice', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('uses Gemini when its key is set, Claude only when chosen or alone', () => {
    vi.stubEnv('AI_PROVIDER', '');
    vi.stubEnv('ANTHROPIC_API_KEY', '');
    vi.stubEnv('GEMINI_API_KEY', '');
    expect(aiProvider()).toBeNull();
    expect(aiEnabled()).toBe(false);
    expect(aiKeyName()).toBe('GEMINI_API_KEY');

    vi.stubEnv('GEMINI_API_KEY', 'g-key');
    vi.stubEnv('ANTHROPIC_API_KEY', 'a-key');
    expect(aiProvider()).toBe('gemini');
    expect(aiModel()).toBe('gemini-4-hydrogen');

    vi.stubEnv('AI_PROVIDER', 'anthropic');
    expect(aiProvider()).toBe('anthropic');
    expect(aiModel()).toBe('claude-opus-5-5');

    vi.stubEnv('AI_PROVIDER', 'gemini');
    vi.stubEnv('GEMINI_API_KEY', '');
    expect(aiEnabled()).toBe(false); // chosen but no key: off, not silently Claude
  });

  it('tries free Gemini models in order; GEMINI_MODEL can name one or a list', () => {
    vi.stubEnv('GEMINI_MODEL', '');
    const best = ['gemini-4-hydrogen', 'gemini-3.8-flash', 'gemini-3.7-flash', 'gemini-3.6-flash', 'gemini-3.5-flash'];
    expect(geminiModels()).toEqual(best);
    // A reader waiting: fast models first, and the background job never uses them.
    const fast = geminiModels({ fast: true });
    expect(fast.slice(0, 3)).toEqual(['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-flash-lite-latest']);
    expect(fast.slice(3)).toEqual(best);
    vi.stubEnv('GEMINI_MODEL', 'models/gemini-3.8-flash, gemini-3.6-flash');
    expect(geminiModels()).toEqual(['gemini-3.8-flash', 'gemini-3.6-flash']);
    expect(geminiModels({ fast: true })).toEqual(['gemini-3.8-flash', 'gemini-3.6-flash']);
  });
});

describe('Gemini schema', () => {
  it('turns nullable fields into type arrays and drops what Gemini does not take', () => {
    const s = toGeminiSchema(z.toJSONSchema(Small));
    expect(s.$schema).toBeUndefined();
    expect(s.properties.note).toEqual({ type: ['string', 'null'] });
    expect(s.properties.n).toEqual({ type: 'integer' });
  });

  it('keeps the description of a nullable object and has no anyOf left in the real schemas', () => {
    const explainer = toGeminiSchema(z.toJSONSchema(StoryExplainer));
    expect(explainer.properties.what_is_it.type).toEqual(['object', 'null']);
    expect(explainer.properties.what_is_it.description).toMatch(/Null when/);
    expect(explainer.properties.what_is_it.properties.kind.enum).toContain('ai_model');
    for (const schema of [explainer, toGeminiSchema(z.toJSONSchema(AskAnswer))]) {
      const text = JSON.stringify(schema);
      expect(text).not.toMatch(/anyOf|\$schema|9007199254740991/);
    }
  });

  it('sends a thinking level only to Gemini 3 and later', () => {
    expect(thinkingLevel('gemini-4-hydrogen', 'medium')).toBe('MEDIUM');
    expect(thinkingLevel('gemini-3.8-flash', 'high')).toBe('HIGH');
    expect(thinkingLevel('gemini-2.5-flash-lite', 'medium')).toBeUndefined();
    expect(thinkingLevel('something-else', 'low')).toBeUndefined();
  });
});

describe('generateWithGemini', () => {
  beforeEach(() => {
    vi.stubEnv('GEMINI_API_KEY', 'test-key');
    vi.stubEnv('GEMINI_MODEL', '');
    vi.stubEnv('AI_PROVIDER', '');
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    resetGeminiPause();
  });
  const sleep = vi.fn(async () => {});

  it('sends the prompt, schema and key the way Google documents, and returns the checked answer', async () => {
    const fetchImpl = vi.fn(async () => answer({ title: 'Hi', note: null, n: 3 }));
    const out = await generateWithGemini({ system: 'SYS', user: 'USER', schema: Small, maxTokens: 1000, effort: 'medium', fetchImpl, sleep });
    expect(out.data).toEqual({ title: 'Hi', note: null, n: 3 });
    expect(out.model).toBe('gemini-4-hydrogen-001');
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe('https://generativelanguage.googleapis.com/v1beta/models/gemini-4-hydrogen:generateContent');
    expect(url).not.toContain('test-key');
    expect(init.headers['x-goog-api-key']).toBe('test-key');
    const body = JSON.parse(init.body);
    expect(body.systemInstruction.parts[0].text).toBe('SYS');
    expect(body.contents).toEqual([{ role: 'user', parts: [{ text: 'USER' }] }]);
    expect(body.generationConfig.responseMimeType).toBe('application/json');
    expect(body.generationConfig.responseJsonSchema.properties.title).toEqual({ type: 'string' });
    expect(body.generationConfig.thinkingConfig).toEqual({ thinkingLevel: 'MEDIUM' });
    expect(body.generationConfig.maxOutputTokens).toBeGreaterThanOrEqual(16384);
  });

  it('rejects answers that do not match the schema, so nothing malformed is saved', async () => {
    const fetchImpl = vi.fn(async () => answer({ title: 5 }));
    await expect(generateWithGemini({ system: 's', user: 'u', schema: Small, fetchImpl, sleep })).rejects.toThrow(/expected schema/);
  });

  it('reports blocked, cut-off and declined answers as errors', async () => {
    const blocked = vi.fn(async () => reply({ promptFeedback: { blockReason: 'SAFETY' } }));
    await expect(generateWithGemini({ system: 's', user: 'u', schema: Small, fetchImpl: blocked, sleep })).rejects.toThrow(/declined.*SAFETY/);
    const cut = vi.fn(async () => answer({ title: 'x', note: null, n: 1 }, { finishReason: 'MAX_TOKENS' }));
    await expect(generateWithGemini({ system: 's', user: 'u', schema: Small, fetchImpl: cut, sleep })).rejects.toThrow(/truncated/);
    const recited = vi.fn(async () => answer({ title: 'x', note: null, n: 1 }, { finishReason: 'RECITATION' }));
    await expect(generateWithGemini({ system: 's', user: 'u', schema: Small, fetchImpl: recited, sleep })).rejects.toThrow(/RECITATION/);
  });

  it('waits and retries when Google says it is busy, then gives up after two retries', async () => {
    const busy = reply({ error: { message: 'quota', details: [{ retryDelay: '7s' }] } }, 429);
    const fetchImpl = vi.fn().mockResolvedValueOnce(busy).mockResolvedValueOnce(answer({ title: 'ok', note: 'n', n: 1 }));
    const wait = vi.fn(async () => {});
    const out = await generateWithGemini({ system: 's', user: 'u', schema: Small, fetchImpl, sleep: wait });
    expect(out.data.title).toBe('ok');
    expect(wait).toHaveBeenCalledWith(7000);

    const always = vi.fn(async () => reply({ error: { message: 'quota' } }, 429));
    await expect(generateWithGemini({ system: 's', user: 'u', schema: Small, fetchImpl: always, sleep })).rejects.toThrow(/Gemini API 429/);
    expect(always).toHaveBeenCalledTimes(3);
  });

  it('stops calling Google until the reset when the daily limit is used up', async () => {
    vi.stubEnv('GEMINI_MODEL', 'gemini-4-hydrogen');
    const daily = reply({ error: { message: 'Generate content requests per day limit exceeded on Free Tier.', details: [{ retryDelay: '85012s' }] } }, 429);
    const fetchImpl = vi.fn(async () => daily);
    const wait = vi.fn(async () => {});
    const first = generateWithGemini({ system: 's', user: 'u', schema: Small, fetchImpl, sleep: wait });
    await expect(first).rejects.toMatchObject({ status: 429, quota: true });
    expect(fetchImpl).toHaveBeenCalledTimes(1); // no pointless retries
    expect(wait).not.toHaveBeenCalled();
    const ok = vi.fn(async () => answer({ title: 'x', note: null, n: 1 }));
    await expect(generateWithGemini({ system: 's', user: 'u', schema: Small, fetchImpl: ok, sleep })).rejects.toThrow(/resumes at/);
    expect(ok).not.toHaveBeenCalled(); // paused: Google is not asked again until the reset
  });

  it('moves to the next free model when one has used up its daily limit, and skips it after that', async () => {
    const daily = reply({ error: { message: 'Generate content requests per day limit exceeded on Free Tier.', details: [{ retryDelay: '85012s' }] } }, 429);
    const fetchImpl = vi.fn().mockResolvedValueOnce(daily).mockImplementation(async () => answer({ title: 'ok', note: null, n: 2 }));
    const out = await generateWithGemini({ system: 's', user: 'u', schema: Small, fetchImpl, sleep });
    expect(out.data.title).toBe('ok');
    expect(fetchImpl.mock.calls[0][0]).toContain('/gemini-4-hydrogen:');
    expect(fetchImpl.mock.calls[1][0]).toContain('/gemini-3.8-flash:');
    await generateWithGemini({ system: 's', user: 'u', schema: Small, fetchImpl, sleep });
    expect(fetchImpl.mock.calls[2][0]).toContain('/gemini-3.8-flash:'); // hydrogen is not asked again today
  });

  it('reports the daily limit only when every model is used up', async () => {
    const daily = reply({ error: { message: 'per day', details: [{ retryDelay: '3600s' }] } }, 429);
    const fetchImpl = vi.fn(async () => daily);
    await expect(generateWithGemini({ system: 's', user: 'u', schema: Small, fetchImpl, sleep })).rejects.toThrow(/every Gemini model; resumes at/);
    expect(fetchImpl).toHaveBeenCalledTimes(5);
  });

  it('asks the fast models first when a reader is waiting', async () => {
    const fetchImpl = vi.fn(async () => answer({ title: 'quick', note: null, n: 3 }));
    await generateWithGemini({ system: 's', user: 'u', schema: Small, fast: true, fetchImpl, sleep });
    expect(fetchImpl.mock.calls[0][0]).toContain('/gemini-3.5-flash-lite:');
  });

  it('does not retry a bad key', async () => {
    const fetchImpl = vi.fn(async () => reply({ error: { message: 'API key not valid' } }, 400));
    await expect(generateWithGemini({ system: 's', user: 'u', schema: Small, fetchImpl, sleep })).rejects.toThrow(/API key not valid/);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });
});
