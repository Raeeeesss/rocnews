import { dayOf, diwaliDay, hijri, istDay, onamDay, vishuDay, ymd } from './seasons.js';

/**
 * The special days that change notifications, each for that one day only (IST).
 * The site's look follows the whole season (seasons.js); notifications do not.
 * On the day every reader gets one greeting, and the day's other alerts carry
 * its icon and wish. To add a day: a line here, an icon in public/icons/days/
 * (scripts/make-day-icons.mjs) and, if it should have its own, a tune in lib/tunes.js.
 */
const DAYS = {
  newyear: { emoji: '🎉', wish: (y) => `Happy New Year ${y}`, body: 'Here is to a year of catching every launch, credit and deadline in time.' },
  republic: { emoji: '🇮🇳', wish: 'Happy Republic Day, India', body: 'Wishing everyone in India a proud Republic Day.' },
  womens: { emoji: '💜', wish: 'Happy Women’s Day', body: 'To every woman who builds, writes, tests, funds and ships technology.' },
  vishu: { emoji: '🌼', wish: 'Happy Vishu', body: 'Wishing you a bright and prosperous year ahead.' },
  earth: { emoji: '🌍', wish: 'Happy Earth Day', body: 'One planet, shared by everyone who builds on it.' },
  labour: { emoji: '🛠️', wish: 'Happy Workers’ Day', body: 'Thank you to everyone whose work keeps things running.' },
  eid: { emoji: '🌙', wish: 'Eid Mubarak', body: 'Wishing you and your family peace and joy.' },
  independence: { emoji: '🇮🇳', wish: 'Happy Independence Day, India', body: 'Wishing everyone in India a happy Independence Day.' },
  onam: { emoji: '🌸', wish: 'Happy Onam', body: 'Wishing you a colourful Onam and a full sadya.' },
  programmers: { emoji: '💻', wish: 'Happy Programmers’ Day', body: 'It is day 256 of the year. May your builds pass first time.' },
  diwali: { emoji: '🪔', wish: 'Happy Diwali', body: 'Wishing you light, joy and a wonderful year ahead.' },
  christmas: { emoji: '🎄', wish: 'Merry Christmas', body: 'Wishing you a warm and happy day with the people you love.' },
};

export const SPECIAL_DAY_IDS = Object.keys(DAYS);

/** Which special day an IST calendar day is, or null. Festivals win over fixed international days. */
function idFor(day) {
  const { y, m, d } = ymd(day);
  if (day === diwaliDay(y)) return 'diwali';
  if (day === onamDay(y)) return 'onam';
  if (day === vishuDay(y)) return 'vishu';
  // Eid in India usually comes the day after the Umm al-Qura date; a day late is still Eid, a day early is not.
  const h = hijri(day - 1);
  if (h && ((h.month === 10 && h.day === 1) || (h.month === 12 && h.day === 10))) return 'eid';
  if (day === dayOf(y, 1, 1) + 255) return 'programmers';
  return { '1-1': 'newyear', '1-26': 'republic', '3-8': 'womens', '4-22': 'earth', '5-1': 'labour', '8-15': 'independence', '12-25': 'christmas' }[`${m}-${d}`] ?? null;
}

let memo = { day: null, value: null };

/** The special day at a moment: { id, year, emoji, wish, body, icon }, or null on ordinary days. */
export function specialDay(date = new Date()) {
  const day = istDay(date);
  if (memo.day === day) return memo.value;
  const id = idFor(day);
  const { y: year } = ymd(day);
  const def = id && DAYS[id];
  const value = def ? { id, year, emoji: def.emoji, wish: typeof def.wish === 'function' ? def.wish(year) : def.wish, body: def.body, icon: `/icons/days/${id}.png` } : null;
  memo = { day, value };
  return value;
}

/** Greetings go out between 9 in the morning and 9 at night, IST. */
export function greetingHours(date = new Date()) {
  const hour = new Date(date.getTime() + 5.5 * 3_600_000).getUTCHours();
  return hour >= 9 && hour < 21;
}

/** Where a greeting leads; the page plays the day's tune (components/pwa/SpecialDayTune.js). */
export const greetingUrl = (id) => `/?wish=${id}`;

/**
 * Dresses a push for the day: its icon, its tune and its wish, which opens the
 * second line (iPhones never show the icon, and cut a long line's end). The
 * headline stays as it is: it may be serious news.
 */
export function dressPush(message, day) {
  if (!day) return message;
  const greeting = message.url === greetingUrl(day.id);
  const wish = `${day.emoji} ${day.wish}`;
  return { ...message, icon: day.icon, tune: day.id, body: greeting ? message.body : [wish, message.body].filter(Boolean).join(' · ') };
}
