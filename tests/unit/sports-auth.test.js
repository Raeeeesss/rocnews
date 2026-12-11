import { describe, expect, it } from 'vitest';
import { mapCricketMatch, mapFootballMatch } from '@/lib/sports/sync.js';
import { hashPassword, passwordProblem, verifyPassword } from '@/lib/auth/password.js';

describe('sports provider mappers (no simulated data)', () => {
  it('maps football-data.org matches', () => {
    const m = mapFootballMatch({
      id: 42, utcDate: '2026-12-12T15:00:00Z', status: 'IN_PLAY', matchday: 16, stage: 'REGULAR_SEASON',
      homeTeam: { id: 1, name: 'Arsenal FC' }, awayTeam: { id: 2, shortName: 'Chelsea' }, score: { fullTime: { home: 1, away: 0 } },
    });
    expect(m).toMatchObject({ provider_id: '42', status: 'live', home_name: 'Arsenal FC', away_name: 'Chelsea', home_score: '1', away_score: '0', matchday: 16 });
    expect(m.starts_at.toISOString()).toBe('2026-12-12T15:00:00.000Z');
  });

  it('leaves scores empty when the provider has none', () => {
    const m = mapFootballMatch({ id: 1, status: 'TIMED', homeTeam: {}, awayTeam: {}, score: { fullTime: { home: null, away: null } } });
    expect(m).toMatchObject({ status: 'scheduled', home_name: 'TBC', home_score: null, away_score: null, starts_at: null });
    expect(mapFootballMatch({ id: 2, status: 'WEIRD' }).status).toBe('unknown');
  });

  it('maps CricketData matches with per-team innings', () => {
    const m = mapCricketMatch({
      id: 'abc', name: 'India vs Australia, 3rd Test, Border-Gavaskar Trophy', series_id: 's1', teams: ['India', 'Australia'],
      dateTimeGMT: '2026-12-10T23:30:00', matchStarted: true, matchEnded: false, status: 'Day 2: Stumps',
      score: [{ inning: 'India Inning 1', r: 320, w: 10, o: 98.2 }, { inning: 'Australia Inning 1', r: 45, w: 2, o: 15 }],
    });
    expect(m).toMatchObject({ provider_id: 'abc', status: 'live', home_score: '320/10 (98.2 ov)', away_score: '45/2 (15 ov)', competition_name: 'Border-Gavaskar Trophy' });
    expect(m.starts_at.toISOString()).toBe('2026-12-10T23:30:00.000Z');
  });
});

describe('local passwords', () => {
  it('hashes with scrypt and verifies (NFKC-normalised)', async () => {
    const h = await hashPassword('correct-horse-battery-9');
    expect(h).toMatch(/^scrypt\$16384\$8\$1\$/);
    expect(await verifyPassword('correct-horse-battery-9', h)).toBe(true);
    expect(await verifyPassword('wrong-password-123', h)).toBe(false);
    expect(await verifyPassword('x', 'not-a-hash')).toBe(false);
    const h2 = await hashPassword('ｐａｓｓｗｏｒｄ１２３４');
    expect(await verifyPassword('password1234', h2)).toBe(true);
  });

  it('enforces the minimum policy', () => {
    expect(passwordProblem('short')).toMatch(/10/);
    expect(passwordProblem('aaaaaaaaaaaa')).toMatch(/predictable/);
    expect(passwordProblem('x'.repeat(201))).toMatch(/200/);
    expect(passwordProblem('a-reasonable-pass')).toBeNull();
  });
});
