import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { THEME_IDS, currentTheme, dayOf, diwaliDay, greetingFor, isoDay, onamDay, vishuDay } from '../../lib/seasons.js';

// Noon IST on an Indian calendar day.
const at = (iso) => new Date(`${iso}T06:30:00Z`);

describe('festival dates are computed, not typed in', () => {
  // Thiruvonam as published by Kerala almanacs and holiday calendars.
  it.each([
    [2015, '2015-08-28'],
    [2016, '2016-09-14'],
    [2017, '2017-09-04'],
    [2018, '2018-08-24'],
    [2019, '2019-09-11'],
    [2020, '2020-08-31'],
    [2021, '2021-08-21'],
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
    [2015, '2015-11-11'],
    [2016, '2016-10-30'],
    [2017, '2017-10-19'],
    [2018, '2018-11-07'],
    [2019, '2019-10-27'],
    [2020, '2020-11-14'],
    [2021, '2021-11-04'],
    [2022, '2022-10-24'],
    [2023, '2023-11-12'],
    [2024, '2024-11-01'],
    [2025, '2025-10-20'],
    [2026, '2026-11-08'],
    [2027, '2027-10-29'],
    [2028, '2028-10-17'],
  ])('Diwali %i is %s', (year, iso) => expect(isoDay(diwaliDay(year))).toBe(iso));

  it('Vishu follows the Medam sankranti, moving to the 15th when it comes after midday', () => {
    expect(isoDay(vishuDay(2025))).toBe('2025-04-14');
    expect(isoDay(vishuDay(2026))).toBe('2026-04-14');
    expect(isoDay(vishuDay(2023))).toBe('2023-04-15');
    expect(isoDay(vishuDay(2027))).toBe('2027-04-15');
  });
});

describe('currentTheme', () => {
  it.each([
    ['2026-12-13', 'winter', null],
    ['2026-12-21', 'christmas', null],
    ['2026-12-25', 'christmas', 'Merry Christmas'],
    ['2026-12-31', 'newyear', 'Happy New Year 2027'],
    ['2027-01-01', 'newyear', 'Happy New Year 2027'],
    ['2027-01-26', 'republic', 'Happy Republic Day'],
    ['2027-02-20', 'winter', null],
    ['2027-04-15', 'vishu', 'Happy Vishu'],
    ['2027-04-20', 'summer', null],
    ['2027-06-10', 'monsoon', null],
    ['2027-08-15', 'independence', 'Happy Independence Day'],
    ['2027-09-12', 'onam', 'Happy Onam'],
    ['2027-10-29', 'diwali', 'Happy Diwali'],
    ['2027-11-20', 'autumn', null],
  ])('%s → %s', (iso, id, greeting) => {
    expect(currentTheme(at(iso))).toEqual({ id, greeting });
  });

  it('runs Onam from Atham, ten days, with the greeting only on the main days', () => {
    const onam = onamDay(2027);
    const day = (n) => new Date((onam + n) * 86_400_000 + 6.5 * 3_600_000);
    expect(currentTheme(day(-10)).id).toBe('monsoon');
    expect(currentTheme(day(-9))).toEqual({ id: 'onam', greeting: null });
    expect(currentTheme(day(-2)).greeting).toBe('Happy Onam');
    expect(currentTheme(day(2)).id).toBe('monsoon');
  });

  it('uses the Islamic calendar for both Eids, with a day either side for moon sighting', () => {
    expect(currentTheme(at('2026-03-20'))).toEqual({ id: 'eid', greeting: 'Eid Mubarak' });
    expect(currentTheme(at('2026-03-22')).id).toBe('eid');
    expect(currentTheme(at('2026-05-27')).id).toBe('eid');
    expect(currentTheme(at('2026-05-31')).id).not.toBe('eid');
  });

  it('follows the date in India, not UTC', () => {
    // 19:00 UTC on 24 Dec is 00:30 IST on Christmas Day.
    expect(currentTheme(new Date('2026-12-24T19:00:00Z')).greeting).toBe('Merry Christmas');
    expect(dayOf(2026, 12, 25)).toBe(Math.floor(Date.UTC(2026, 11, 25) / 86_400_000));
  });
});

describe('greetings and drawings', () => {
  it('greets festivals, never plain seasons, and wishes next year in late December', () => {
    expect(greetingFor('onam')).toBe('Happy Onam');
    expect(greetingFor('winter')).toBeNull();
    expect(greetingFor('monsoon')).toBeNull();
    expect(greetingFor('newyear', at('2026-12-31'))).toBe('Happy New Year 2027');
    expect(greetingFor('newyear', at('2027-01-02'))).toBe('Happy New Year 2027');
  });

  it('every theme has a scene in the client', () => {
    const scene = readFileSync(new URL('../../components/site/seasonal/Scene.js', import.meta.url), 'utf8');
    expect(THEME_IDS).toHaveLength(12);
    for (const id of THEME_IDS) expect(scene).toMatch(new RegExp(`\\n  ${id}: \\{`));
  });

  it('every picture the scenes use is in public/seasonal', () => {
    const files = ['components/site/seasonal/Scene.js'].map((f) => readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8')).join('\n');
    const names = new Set([...files.matchAll(/(?:pic|name=)\(?['"]([a-z]+)['"]/g)].map((m) => m[1]));
    expect(names.size).toBeGreaterThanOrEqual(9);
    for (const name of names) expect(() => readFileSync(new URL(`../../public/seasonal/${name}.webp`, import.meta.url))).not.toThrow();
  });
});
