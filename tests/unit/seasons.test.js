import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { EFFECTS, currentTheme, dayOf, diwaliDay, isoDay, onamDay, vishuDay } from '../../lib/seasons.js';

// Noon IST on an Indian calendar day.
const at = (iso) => new Date(`${iso}T06:30:00Z`);

describe('festival dates are computed, not typed in', () => {
  // Thiruvonam as published by Kerala almanacs and holiday calendars.
  it.each([
    [2022, '2022-09-08'],
    [2023, '2023-08-29'],
    [2024, '2024-09-15'], // Thiruvonam fell twice in Chingam: the second counts
    [2025, '2025-09-05'],
    [2026, '2026-08-26'],
    [2027, '2027-09-12'],
    [2028, '2028-09-01'],
  ])('Onam %i is %s', (year, iso) => expect(isoDay(onamDay(year))).toBe(iso));

  // Lakshmi Puja (main Diwali day) as listed by Drik Panchang.
  it.each([
    [2022, '2022-10-24'],
    [2023, '2023-11-12'],
    [2025, '2025-10-20'],
    [2026, '2026-11-08'],
    [2027, '2027-10-29'],
    [2028, '2028-10-17'],
  ])('Diwali %i is %s', (year, iso) => expect(isoDay(diwaliDay(year))).toBe(iso));

  it('Vishu follows the Medam sankranti, moving to the 15th when it comes late in the day', () => {
    expect(isoDay(vishuDay(2025))).toBe('2025-04-14');
    expect(isoDay(vishuDay(2023))).toBe('2023-04-15');
  });
});

describe('currentTheme', () => {
  it.each([
    ['2026-12-13', 'winter', 'snow', null],
    ['2026-12-21', 'christmas', 'christmas', null],
    ['2026-12-25', 'christmas', 'christmas', 'Merry Christmas'],
    ['2026-12-31', 'newyear', 'confetti', 'Happy New Year 2027'],
    ['2027-01-01', 'newyear', 'confetti', 'Happy New Year 2027'],
    ['2027-01-26', 'republic', 'tricolour', 'Happy Republic Day'],
    ['2027-02-20', 'winter', 'snow', null],
    ['2027-04-20', 'summer', 'sun', null],
    ['2027-06-10', 'monsoon', 'rain', null],
    ['2027-08-15', 'independence', 'tricolour', 'Happy Independence Day'],
    ['2027-09-12', 'onam', 'petals', 'Happy Onam'],
    ['2027-10-29', 'diwali', 'sparks', 'Happy Diwali'],
    ['2027-11-20', 'autumn', 'leaves', null],
  ])('%s → %s', (iso, id, effect, greeting) => {
    expect(currentTheme(at(iso))).toEqual({ id, effect, greeting });
  });

  it('runs Onam from Atham, ten days, with the greeting only on the main days', () => {
    const onam = onamDay(2027);
    const day = (n) => new Date((onam + n) * 86_400_000 + 6.5 * 3_600_000);
    expect(currentTheme(day(-10)).id).toBe('monsoon');
    expect(currentTheme(day(-9))).toMatchObject({ id: 'onam', greeting: null });
    expect(currentTheme(day(-2)).greeting).toBe('Happy Onam');
    expect(currentTheme(day(2)).id).toBe('monsoon');
  });

  it('uses the Islamic calendar for both Eids, with a day either side for moon sighting', () => {
    expect(currentTheme(at('2026-03-20'))).toMatchObject({ id: 'eid', greeting: 'Eid Mubarak' });
    expect(currentTheme(at('2026-03-22')).id).toBe('eid');
    expect(currentTheme(at('2026-05-27')).id).toBe('eid');
    expect(currentTheme(at('2026-05-31')).id).not.toBe('eid');
  });

  it('follows the date in India, not UTC', () => {
    // 19:00 UTC on 24 Dec is 00:30 IST on Christmas Day.
    expect(currentTheme(new Date('2026-12-24T19:00:00Z')).greeting).toBe('Merry Christmas');
    expect(dayOf(2026, 12, 25)).toBe(Math.floor(Date.UTC(2026, 11, 25) / 86_400_000));
  });

  it('every effect has a drawing in the client', () => {
    const client = readFileSync(new URL('../../components/site/SeasonalEffects.js', import.meta.url), 'utf8');
    for (const effect of EFFECTS) expect(client).toMatch(new RegExp(`\\n  ${effect}: \\{`));
  });
});
