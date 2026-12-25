import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { dayOf } from '../../lib/seasons.js';
import { SPECIAL_DAY_IDS, dressPush, greetingHours, greetingUrl, specialDay } from '../../lib/special-days.js';
import { tuneSeconds } from '../../lib/tunes.js';

const at = (iso) => new Date(`${iso}T06:30:00Z`); // noon IST

describe('special days', () => {
  it.each([
    ['2026-12-24', null], ['2026-12-25', 'christmas'], ['2026-12-26', null], ['2026-12-31', null],
    ['2027-01-01', 'newyear'], ['2027-01-02', null], ['2027-01-26', 'republic'], ['2027-03-08', 'womens'],
    ['2027-04-14', null], ['2027-04-15', 'vishu'], ['2027-04-22', 'earth'], ['2027-05-01', 'labour'],
    ['2027-08-15', 'independence'], ['2027-09-11', null], ['2027-09-12', 'onam'], ['2027-09-13', 'programmers'],
    ['2027-10-28', null], ['2027-10-29', 'diwali'], ['2027-10-30', null],
  ])('%s is %s', (iso, id) => expect(specialDay(at(iso))?.id ?? null).toBe(id));

  it('gives each festival exactly one day (Eid twice) in every year', () => {
    for (const year of [2026, 2027, 2028]) {
      const seen = {};
      for (let d = dayOf(year, 1, 1); d < dayOf(year + 1, 1, 1); d += 1) {
        const id = specialDay(new Date(d * 86_400_000 + 6.5 * 3_600_000))?.id;
        if (id) seen[id] = (seen[id] || 0) + 1;
      }
      const { eid, ...rest } = seen;
      expect(eid).toBe(2);
      expect(Object.values(rest).every((n) => n === 1)).toBe(true);
    }
  });

  it('follows the date in India and greets from 9 to 21', () => {
    expect(specialDay(new Date('2026-12-24T18:29:00Z'))).toBeNull();
    expect(specialDay(new Date('2026-12-24T18:31:00Z')).id).toBe('christmas');
    expect(greetingHours(new Date('2026-12-25T03:29:00Z'))).toBe(false);
    expect(greetingHours(new Date('2026-12-25T03:30:00Z'))).toBe(true);
    expect(greetingHours(new Date('2026-12-25T15:30:00Z'))).toBe(false);
  });

  it('dresses alerts without touching the headline, and leaves ordinary days alone', () => {
    const day = specialDay(at('2026-12-25'));
    const msg = { title: 'Data breach at Acme', body: 'Security · WIRED', url: '/story/x' };
    expect(dressPush(msg, day)).toEqual({ ...msg, body: '🎄 Merry Christmas · Security · WIRED', icon: '/icons/days/christmas.png', tune: 'christmas' });
    expect(dressPush({ ...msg, url: greetingUrl('christmas') }, day).body).toBe('Security · WIRED');
    expect(dressPush(msg, null)).toBe(msg);
  });

  it('has an icon and a short tune for every day', () => {
    for (const id of SPECIAL_DAY_IDS) {
      expect(existsSync(new URL(`../../public/icons/days/${id}.png`, import.meta.url))).toBe(true);
      expect(tuneSeconds(id)).toBeLessThan(8);
    }
  });
});
