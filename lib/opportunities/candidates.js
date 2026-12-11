/**
 * Opportunity discovery from incoming news. Produces CANDIDATES for editorial
 * review, never published opportunities: a human (or, when configured, AI
 * extraction followed by human approval) must verify against the official page.
 */

const SIGNALS = [
  ['applications_open', /\b(applications? (are |is )?(now )?open|now accepting applications|opens? applications|apply now)\b/i],
  ['deadline', /\b(deadline|last date|apply by|closes on|applications close)\b/i],
  ['accelerator', /\b(accelerator|incubator|incubation) (programme|program|cohort)\b|\bcohort\b/i],
  ['grant', /\b(grants?|seed fund|funding scheme|fund of funds)\b/i],
  ['credits', /\b(free|startup|cloud|API|AI) credits\b/i],
  ['fellowship', /\b(fellowships?|scholarships?)\b/i],
  ['competition', /\b(hackathons?|innovation challenge|startup challenge|pitch competition|grand challenge|prize)\b/i],
  ['call', /\bcall for (applications|proposals|startups|papers|participants)\b/i],
  ['internship', /\binternships?\b/i],
];

const STRONG = new Set(['applications_open', 'call', 'deadline']);

const MONTHS = 'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?';
const DATE_PATTERNS = [
  new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(${MONTHS})\\.?,?\\s+(\\d{4})\\b`, 'i'),
  new RegExp(`\\b(${MONTHS})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(\\d{4})\\b`, 'i'),
];

/** Extract a date mentioned near deadline language (best effort; editors verify). */
export function guessDeadline(text) {
  const near = String(text).match(/(deadline|last date|apply by|closes on|applications close|until)[^.]{0,80}/i);
  const target = near ? near[0] : null;
  if (!target) return null;
  for (const rx of DATE_PATTERNS) {
    const m = target.match(rx);
    if (!m) continue;
    const [, a, b, year] = m;
    const dayFirst = /^\d/.test(a);
    const day = dayFirst ? a : b;
    const month = dayFirst ? b : a;
    const d = new Date(`${day} ${month} ${year} 23:59:00 UTC`);
    if (!Number.isNaN(d.getTime())) return d.toISOString();
  }
  return null;
}

/** @returns {{signals:string[], extracted:object}|null} */
export function extractOpportunitySignals({ title, summary = '' }) {
  const text = `${title} ${summary}`;
  const signals = SIGNALS.filter(([, rx]) => rx.test(text)).map(([name]) => name);
  if (!signals.length) return null;
  const strong = signals.some((s) => STRONG.has(s));
  // Require one strong signal, or two distinct weak ones, to limit noise.
  if (!strong && signals.length < 2) return null;
  return { signals, extracted: { deadline_guess: guessDeadline(text), detected_from: 'rules' } };
}
