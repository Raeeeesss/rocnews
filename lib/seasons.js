/**
 * Seasonal and festival effects, worked out from the date alone so they change
 * by themselves every year with no edits: fixed-date days (Christmas, New Year,
 * Republic and Independence Day), lunar festivals from the positions of the Sun
 * and Moon (Onam, Vishu, Diwali), the two Eids from the Islamic (Umm al-Qura)
 * calendar built into every browser and Node, and the Indian seasons by month.
 *
 * All dates are Indian Standard Time calendar days. Lunar dates can differ by a
 * day between almanacs and moon sightings, so each festival runs over a few
 * days around the computed date. Server and client safe; no network.
 */

const DAY = 86_400_000;
const IST = 5.5 * 3_600_000;
const rad = Math.PI / 180;
const norm = (x) => ((x % 360) + 360) % 360;

/* ----------------------------------------------------------------- days */

/** IST calendar date of a moment, as a day number (days since 1970-01-01). */
export function istDay(date = new Date()) {
  return Math.floor((date.getTime() + IST) / DAY);
}

export function dayOf(y, m, d) {
  return Math.floor(Date.UTC(y, m - 1, d) / DAY);
}

export function ymd(day) {
  const d = new Date(day * DAY);
  return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() };
}

export function isoDay(day) {
  return new Date(day * DAY).toISOString().slice(0, 10);
}

/** The moment it is `hours` o'clock IST on an IST day. */
function atIst(day, hours) {
  return new Date(day * DAY - IST + hours * 3_600_000);
}

/* ------------------------------------------------------------ astronomy */
// Low-precision formulas from Meeus, "Astronomical Algorithms" (ch. 25, 47):
// the Sun to about 0.01°, the Moon to about 0.01° with the terms below, far
// finer than the 13.3° nakshatra or 30° rashi they are compared against.

function centuries(date) {
  return (date.getTime() / DAY + 2440587.5 - 2451545) / 36525;
}

/** Apparent tropical longitude of the Sun, degrees. */
export function sunLongitude(date) {
  const T = centuries(date);
  const L0 = 280.46646 + 36000.76983 * T + 0.0003032 * T * T;
  const M = (357.52911 + 35999.05029 * T - 0.0001537 * T * T) * rad;
  const C =
    (1.914602 - 0.004817 * T - 0.000014 * T * T) * Math.sin(M) +
    (0.019993 - 0.000101 * T) * Math.sin(2 * M) +
    0.000289 * Math.sin(3 * M);
  const omega = (125.04 - 1934.136 * T) * rad;
  return norm(L0 + C - 0.00569 - 0.00478 * Math.sin(omega));
}

// [D, M, M', F, coefficient in 1e-6 degrees] — Meeus table 47.A, largest terms.
const MOON_TERMS = [
  [0, 0, 1, 0, 6288774], [2, 0, -1, 0, 1274027], [2, 0, 0, 0, 658314], [0, 0, 2, 0, 213618],
  [0, 1, 0, 0, -185116], [0, 0, 0, 2, -114332], [2, 0, -2, 0, 58793], [2, -1, -1, 0, 57066],
  [2, 0, 1, 0, 53322], [2, -1, 0, 0, 45758], [0, 1, -1, 0, -40923], [1, 0, 0, 0, -34720],
  [0, 1, 1, 0, -30383], [2, 0, 0, -2, 15327], [0, 0, 1, 2, -12528], [0, 0, 1, -2, 10980],
  [4, 0, -1, 0, 10675], [0, 0, 3, 0, 10034], [4, 0, -2, 0, 8548], [2, 1, -1, 0, -7888],
  [2, 1, 0, 0, -6766], [1, 0, -1, 0, -5163], [1, 1, 0, 0, 4987], [2, -1, 1, 0, 4036],
  [2, 0, 2, 0, 3994], [4, 0, 0, 0, 3861], [2, 0, -3, 0, 3665], [0, 1, -2, 0, -2689],
  [2, 0, -1, 2, -2602], [2, -1, -2, 0, 2390], [1, 0, 1, 0, -2348], [2, -2, 0, 0, 2236],
  [0, 1, 2, 0, -2120], [0, 2, 0, 0, -2069], [2, -2, -1, 0, 2048], [2, 0, 1, -2, -1773],
  [2, 0, 0, 2, -1595], [4, -1, -1, 0, 1215], [0, 0, 2, 2, -1110],
];

/** Tropical longitude of the Moon, degrees. */
export function moonLongitude(date) {
  const T = centuries(date);
  const Lp = 218.3164477 + 481267.88123421 * T - 0.0015786 * T * T;
  const D = 297.8501921 + 445267.1114034 * T - 0.0018819 * T * T;
  const M = 357.5291092 + 35999.0502909 * T - 0.0001536 * T * T;
  const Mp = 134.9633964 + 477198.8675055 * T + 0.0087414 * T * T;
  const F = 93.272095 + 483202.0175233 * T - 0.0036539 * T * T;
  const E = 1 - 0.002516 * T - 0.0000074 * T * T;
  let sum = 0;
  for (const [d, m, mp, f, c] of MOON_TERMS) {
    const e = m === 0 ? 1 : Math.abs(m) === 1 ? E : E * E;
    sum += c * e * Math.sin((d * D + m * M + mp * Mp + f * F) * rad);
  }
  const A1 = (119.75 + 131.849 * T) * rad;
  const A2 = (53.09 + 479264.29 * T) * rad;
  sum += 3958 * Math.sin(A1) + 1962 * Math.sin((Lp - F) * rad) + 318 * Math.sin(A2);
  return norm(Lp + sum / 1e6);
}

/** Lahiri (Chitrapaksha) ayanamsa, used by Indian almanacs. */
function ayanamsa(date) {
  return 23.853 + 1.3969 * centuries(date);
}

export const siderealSun = (date) => norm(sunLongitude(date) - ayanamsa(date));
export const siderealMoon = (date) => norm(moonLongitude(date) - ayanamsa(date));

/** Moon minus Sun, 0–360°: 0 at new moon. */
const elongation = (date) => norm(moonLongitude(date) - sunLongitude(date));

/** First moment after `from` when f(t) (an angle) passes `target`, to the minute. */
function crossing(f, target, from, maxDays) {
  const ahead = (t) => norm(f(t) - target) < 180; // already past the target
  let lo = from.getTime();
  const end = lo + maxDays * DAY;
  const step = DAY / 4;
  let prev = ahead(new Date(lo));
  for (let t = lo + step; t <= end; t += step) {
    const now = ahead(new Date(t));
    if (now && !prev) {
      let a = t - step;
      let b = t;
      while (b - a > 60_000) {
        const mid = (a + b) / 2;
        if (ahead(new Date(mid))) b = mid;
        else a = mid;
      }
      return new Date(b);
    }
    prev = now;
    lo = t;
  }
  return null;
}

/** The moment the Sun enters a sidereal sign (0 = Mesha … 6 = Tula), searching from `from`. */
export function sankranti(sign, from) {
  return crossing(siderealSun, sign * 30, from, 40);
}

/* -------------------------------------------------------------- festivals */

const NAKSHATRA = 360 / 27;
const THIRUVONAM = 21; // Shravana, the 22nd nakshatra (280°–293°20′)

/**
 * Onam (Thiruvonam): the day of the Malayalam month Chingam on which the
 * Thiruvonam nakshatra holds six nazhika (2 h 24 min) after sunrise. When it
 * falls twice in Chingam, Onam is the second. A Malayalam day belongs to the
 * month whose sankranti came before three-fifths of its daytime (about 13:45).
 */
export function onamDay(year) {
  const inChingam = (day) => {
    const s = siderealSun(atIst(day, 13.75));
    return s >= 120 && s < 150;
  };
  const hits = [];
  for (let day = dayOf(year, 8, 5); day <= dayOf(year, 9, 25); day += 1) {
    if (!inChingam(day)) continue;
    if (Math.floor(siderealMoon(atIst(day, 6.25 + 2.4)) / NAKSHATRA) === THIRUVONAM) hits.push(day);
  }
  if (!hits.length) return null;
  // Separate runs ~27 days apart: take the later one; within a run, its first day.
  const runs = hits.filter((d, i) => i === 0 || d - hits[i - 1] > 1);
  return runs[runs.length - 1];
}

/**
 * Vishu: the first day of the Malayalam month Medam, which begins with the
 * Sun's entry into sidereal Aries; after three-fifths of the daytime (about
 * 13:45) the month, and Vishu, start the next day.
 */
export function vishuDay(year) {
  const t = sankranti(0, new Date(Date.UTC(year, 2, 25)));
  if (!t) return null;
  const day = istDay(t);
  return t >= atIst(day, 13.75) ? day + 1 : day;
}

/**
 * Diwali (Lakshmi Puja): the new moon ending the lunar month Ashvin, the
 * month in which the Sun enters Tula. It is kept on the evening the Amavasya
 * tithi (the last 12° before conjunction) covers sunset.
 */
export function diwaliDay(year) {
  const tula = sankranti(6, new Date(Date.UTC(year, 8, 20)));
  if (!tula) return null;
  const newMoon = crossing(elongation, 0, tula, 32);
  if (!newMoon) return null;
  const amavasyaStart = crossing(elongation, 348, new Date(newMoon.getTime() - 2 * DAY), 2);
  // The latest evening (18:00 IST) inside the tithi.
  let day = istDay(newMoon);
  if (newMoon < atIst(day, 18)) day -= 1;
  if (amavasyaStart && atIst(day, 18) < amavasyaStart) day += 1;
  return day;
}

let hijriFormat;
/** Islamic (Umm al-Qura) month and day for an IST day, or null if the runtime has no such calendar. */
export function hijri(day) {
  try {
    hijriFormat ||= new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'numeric', timeZone: 'UTC' });
    if (!hijriFormat.resolvedOptions().calendar.startsWith('islamic')) return null;
    const parts = hijriFormat.formatToParts(new Date(day * DAY + 12 * 3_600_000));
    const get = (type) => Number(parts.find((p) => p.type === type)?.value);
    return { month: get('month'), day: get('day') };
  } catch {
    return null;
  }
}

/* ---------------------------------------------------------------- themes */

/**
 * Every theme the site can show, with the greeting printed in the masthead
 * on the festival itself (seasons have none). Festivals win over the season
 * they fall in; currentTheme() below applies that priority.
 */
export const THEMES = {
  winter: { label: 'Winter' },
  christmas: { label: 'Christmas', greeting: 'Merry Christmas' },
  newyear: { label: 'New Year', greeting: (y) => `Happy New Year ${y}` },
  republic: { label: 'Republic Day', greeting: 'Happy Republic Day' },
  summer: { label: 'Summer' },
  vishu: { label: 'Vishu', greeting: 'Happy Vishu' },
  eid: { label: 'Eid', greeting: 'Eid Mubarak' },
  monsoon: { label: 'Monsoon' },
  independence: { label: 'Independence Day', greeting: 'Happy Independence Day' },
  onam: { label: 'Onam', greeting: 'Happy Onam' },
  autumn: { label: 'Autumn' },
  diwali: { label: 'Diwali', greeting: 'Happy Diwali' },
};

export const THEME_IDS = Object.keys(THEMES);

/** The masthead greeting a theme shows on its main day (used for ?season= previews). */
export function greetingFor(id, date = new Date()) {
  const g = THEMES[id]?.greeting;
  if (!g) return null;
  if (typeof g !== 'function') return g;
  const { y, m } = ymd(istDay(date));
  return g(m === 12 ? y + 1 : y);
}

const cache = new Map();
function yearly(key, year, fn) {
  const k = `${key}:${year}`;
  if (!cache.has(k)) cache.set(k, fn(year));
  return cache.get(k);
}

const within = (day, centre, before, after) => centre != null && day >= centre - before && day <= centre + after;

/** Eid al-Fitr (1 Shawwal) or Eid al-Adha (10 Dhu al-Hijjah) on the Umm al-Qura calendar near this day. */
function eidNear(day, before, after) {
  for (let d = day - after; d <= day + before; d += 1) {
    const h = hijri(d);
    if (!h) return null;
    if (h.month === 10 && h.day === 1) return 'Eid ul-Fitr';
    if (h.month === 12 && h.day === 10) return 'Eid ul-Adha';
  }
  return null;
}

/**
 * The theme for a moment (default now), as { id, greeting|null }. Greetings
 * appear only on the festival's main days, never for a season.
 */
export function currentTheme(date = new Date()) {
  const day = istDay(date);
  const { y, m, d } = ymd(day);
  const main = (id) => ({ id, greeting: greetingFor(id, date) });
  const quiet = (id) => ({ id, greeting: null });

  // India may see the moon a day after the Gulf: from the day before to two days after.
  if (eidNear(day, 1, 2)) return main('eid');

  const diwali = yearly('diwali', y, diwaliDay);
  if (within(day, diwali, 1, 1)) return main('diwali');

  // Onam season: Atham to the day after Thiruvonam; the greeting on the main days.
  const onam = yearly('onam', y, onamDay);
  if (within(day, onam, 9, 1)) return within(day, onam, 2, 1) ? main('onam') : quiet('onam');

  const vishu = yearly('vishu', y, vishuDay);
  if (within(day, vishu, 1, 0)) return day === vishu ? main('vishu') : quiet('vishu');

  if ((m === 12 && d === 31) || (m === 1 && d <= 2)) return main('newyear');
  if (m === 12 && d >= 20) return d >= 24 && d <= 26 ? main('christmas') : quiet('christmas');
  if (m === 1 && d === 26) return main('republic');
  if (m === 8 && d === 15) return main('independence');

  if (m === 12 || m <= 2) return quiet('winter');
  if (m <= 5) return quiet('summer');
  if (m <= 9) return quiet('monsoon');
  return quiet('autumn');
}
