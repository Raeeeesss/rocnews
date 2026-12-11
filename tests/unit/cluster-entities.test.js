import { describe, expect, it } from 'vitest';
import { findClusterMatch, headlineSimilarity, isSameStory } from '@/lib/ingestion/cluster.js';
import { buildEntityMatcher } from '@/lib/ingestion/entities.js';

describe('clustering', () => {
  it('matches differently-worded headlines about the same event', () => {
    const sim = headlineSimilarity('Federal Reserve holds interest rates steady in December', 'Fed holds rates steady as Federal Reserve signals caution');
    expect(isSameStory(sim)).toBe(true);
  });

  it('does not merge unrelated stories', () => {
    const sim = headlineSimilarity('Nvidia reports record revenue on AI demand', 'WhatsApp rolls out usernames to beta testers');
    expect(sim.shared).toBe(0);
    expect(isSameStory(sim)).toBe(false);
  });

  it('picks the closest of several candidates', () => {
    const candidates = [
      { id: 'a', headline: 'Google releases Gemini update for Android phones', category: 'apps' },
      { id: 'b', headline: 'WhatsApp is testing usernames for beta testers on Android', category: 'apps' },
    ];
    const m = findClusterMatch({ title: 'WhatsApp testing usernames for Android beta testers', category: 'apps' }, candidates);
    expect(m?.story.id).toBe('b');
  });

  it('returns null when nothing matches', () => {
    expect(findClusterMatch({ title: 'Completely different headline here', category: 'industry' }, [{ id: 'x', headline: 'Apple unveils new iPad', category: 'devices' }])).toBeNull();
  });
});

describe('entity matcher', () => {
  const match = buildEntityMatcher([
    { id: '1', slug: 'apple', name: 'Apple', kind: 'company', match_terms: ['Apple'] },
    { id: '2', slug: 'openai', name: 'OpenAI', kind: 'company', match_terms: ['OpenAI', 'ChatGPT'] },
    { id: '3', slug: 'kerala', name: 'Kerala', kind: 'place', match_terms: ['kerala'] },
  ]);

  it('is case-sensitive for capitalised terms and boundary-aware', () => {
    expect(match('apple pie recipes').map((e) => e.slug)).toEqual([]);
    expect(match('Apple launches iPhone').map((e) => e.slug)).toEqual(['apple']);
    expect(match('Pineapple prices rise').map((e) => e.slug)).toEqual([]);
  });

  it('is case-insensitive for lowercase terms and weights title mentions', () => {
    const found = match('ChatGPT update', 'OpenAI said KERALA users ...');
    expect(found[0]).toMatchObject({ slug: 'openai', salience: 3 });
    expect(found.map((e) => e.slug)).toContain('kerala');
  });
});
