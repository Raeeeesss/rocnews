import { describe, expect, it } from 'vitest';
import { parseSeen } from '../../lib/seen.js';

describe('the last-look cookie', () => {
  const now = new Date('2026-12-15T18:00:00Z');

  it('reads a time', () => {
    expect(parseSeen('2026-12-15T17:30:00.000Z', now)?.toISOString()).toBe('2026-12-15T17:30:00.000Z');
  });

  it('ignores a missing or broken value (first look: nothing is marked new)', () => {
    expect(parseSeen(undefined, now)).toBeNull();
    expect(parseSeen('', now)).toBeNull();
    expect(parseSeen('yesterday-ish', now)).toBeNull();
  });

  it('never trusts a time in the future', () => {
    expect(parseSeen('2030-01-01T00:00:00Z', now)?.toISOString()).toBe(now.toISOString());
  });
});
