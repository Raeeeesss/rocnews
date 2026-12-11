import { describe, expect, it } from 'vitest';
import { deriveVerification, publicationDecision, recencyFactor, scoreStory } from '@/lib/ingestion/score.js';
import { daysUntil, effectiveStatus, isActionable } from '@/lib/opportunities/status.js';

describe('importance scoring', () => {
  it('ranks corroborated primary-source stories above single tier-3 posts', () => {
    const strong = scoreStory({ best_tier: 1, publisher_count: 4, category: 'industry', signals: [] });
    const weak = scoreStory({ best_tier: 3, publisher_count: 1, category: 'industry', signals: [] });
    expect(strong.importance).toBeGreaterThan(weak.importance);
    expect(strong.breakdown.reasons).toEqual(expect.arrayContaining(['Primary source (official announcement or record)', 'Covered by 4 independent publishers']));
  });

  it('applies explained penalties for rumours and unverified tiers', () => {
    const base = scoreStory({ best_tier: 2, publisher_count: 1, category: 'apps', signals: [] });
    const rumour = scoreStory({ best_tier: 2, publisher_count: 1, category: 'apps', signals: ['rumour'] });
    expect(rumour.importance).toBeLessThan(base.importance);
    expect(rumour.breakdown.penalties).toContain('Unconfirmed / rumour language');
    expect(scoreStory({ best_tier: 4, publisher_count: 1, category: 'industry', signals: [] }).breakdown.penalties).toContain('Unverified source tier');
  });

  it('rewards actionable offers with an explained reason', () => {
    const plain = scoreStory({ best_tier: 2, publisher_count: 1, category: 'ai', signals: [] });
    const credits = scoreStory({ best_tier: 2, publisher_count: 1, category: 'ai', signals: ['credits', 'actionable'] });
    expect(credits.importance).toBeGreaterThan(plain.importance);
    expect(credits.breakdown.reasons).toContain('Free credits on offer');
  });

  it('does not take popularity as an input and stays within 0–100', () => {
    const s = scoreStory({ best_tier: 1, publisher_count: 50, category: 'industry', signals: ['opportunity', 'deadline', 'breaking'], is_breaking: true, views: 1e9, likes: 1e9 });
    expect(s.importance).toBeLessThanOrEqual(100);
    expect(Object.keys(s.breakdown)).not.toContain('views');
  });

  it('halves with the recency half-life', () => {
    const now = new Date('2026-12-11T00:00:00Z');
    expect(recencyFactor(now, now)).toBe(1);
    expect(recencyFactor(new Date(now - 18 * 3600000), now)).toBeCloseTo(0.5, 5);
  });

  it('derives verification status and confidence from evidence', () => {
    expect(deriveVerification({ best_tier: 1, publisher_count: 1 })).toEqual({ verification_status: 'primary_confirmed', confidence: 'high' });
    expect(deriveVerification({ best_tier: 2, publisher_count: 2 })).toEqual({ verification_status: 'corroborated', confidence: 'medium' });
    expect(deriveVerification({ best_tier: 2, publisher_count: 1 })).toEqual({ verification_status: 'single_source', confidence: 'medium' });
    expect(deriveVerification({ best_tier: 4, publisher_count: 1 })).toEqual({ verification_status: 'unverified', confidence: 'low' });
    expect(deriveVerification({ best_tier: 1, publisher_count: 5, current: 'corrected' })).toEqual({ verification_status: 'corrected', confidence: 'medium' });
  });

  it('never auto-publishes tier-4 sources', () => {
    expect(publicationDecision({ best_tier: 1 })).toBe('published');
    expect(publicationDecision({ best_tier: 3 })).toBe('published');
    expect(publicationDecision({ best_tier: 4 })).toBe('draft');
  });
});

describe('opportunity status', () => {
  const now = new Date('2026-12-11T12:00:00Z');
  const d = (days) => new Date(now.getTime() + days * 86400000);

  it('editor-confirmed blocking states always win', () => {
    for (const m of ['CLOSED', 'PAUSED', 'FULL']) expect(effectiveStatus({ manual: m, nextDeadline: d(30), now })).toBe(m);
  });

  it('never shows an expired programme as open', () => {
    expect(effectiveStatus({ manual: 'OPEN', lastDeadline: d(-1), now })).toBe('CLOSED');
    expect(effectiveStatus({ manual: 'LIMITED', lastDeadline: d(-0.01), now })).toBe('CLOSED');
  });

  it('rolling programmes stay open after old deadlines', () => {
    expect(effectiveStatus({ manual: 'OPEN', lastDeadline: d(-10), rolling: true, now })).toBe('OPEN');
  });

  it('computes UPCOMING / DEADLINE SOON / LIMITED / UNKNOWN', () => {
    expect(effectiveStatus({ manual: 'OPEN', opensAt: d(3), now })).toBe('UPCOMING');
    expect(effectiveStatus({ manual: 'UPCOMING', now })).toBe('UPCOMING');
    expect(effectiveStatus({ manual: 'OPEN', nextDeadline: d(5), lastDeadline: d(5), now })).toBe('DEADLINE SOON');
    expect(effectiveStatus({ manual: 'OPEN', nextDeadline: d(20), lastDeadline: d(20), now })).toBe('OPEN');
    expect(effectiveStatus({ manual: 'LIMITED', nextDeadline: d(20), now })).toBe('LIMITED');
    expect(effectiveStatus({ manual: 'UNKNOWN', now })).toBe('UNKNOWN');
    // An UPCOMING programme whose opening date has passed is open.
    expect(effectiveStatus({ manual: 'UPCOMING', opensAt: d(-1), now })).toBe('OPEN');
  });

  it('actionable statuses and day counts', () => {
    expect(['OPEN', 'DEADLINE SOON', 'LIMITED'].every(isActionable)).toBe(true);
    expect(['CLOSED', 'UPCOMING', 'PAUSED', 'FULL', 'UNKNOWN'].some(isActionable)).toBe(false);
    expect(daysUntil(d(2.5), now)).toBe(3);
    expect(daysUntil(null, now)).toBeNull();
  });
});
