/**
 * Editorial importance scoring. Popularity is deliberately NOT an input.
 * `importance` (0–100) is time-independent and stored; recency is applied at
 * query time (see HOT_RANK_SQL) so rankings stay fresh without rewrites.
 */

const TIER_CREDIBILITY = { 1: 1.0, 2: 0.85, 3: 0.55, 4: 0.2 };

export const CATEGORY_WEIGHT = {
  ai: 0.95, security: 0.9, developers: 0.85, apps: 0.85, startups: 0.85, industry: 0.8,
  devices: 0.75, tools: 0.75, research: 0.7, markets: 0.8,
};

const WEIGHTS = { credibility: 0.3, corroboration: 0.3, category: 0.15, opportunity: 0.15, urgency: 0.1 };

/**
 * @param {{best_tier:number, publisher_count:number, category:string, signals:string[], is_breaking?:boolean}} s
 * @returns {{importance:number, breakdown:object}}
 */
export function scoreStory(s) {
  const signals = new Set(s.signals || []);
  const credibility = TIER_CREDIBILITY[s.best_tier] ?? 0.5;
  const corroboration = Math.min(1, Math.log2(1 + Math.max(1, s.publisher_count)) / Math.log2(6));
  const category = CATEGORY_WEIGHT[s.category] ?? 0.7;
  // "Act now" value: offers, credits, programmes and deadlines rank highest; early access and free tiers next.
  const opportunity = signals.has('deadline') || signals.has('credits') || signals.has('opportunity') ? 1
    : signals.has('free') || signals.has('early_access') ? 0.8
    : signals.has('rollout') || signals.has('beta') || signals.has('pricing') ? 0.35
    : 0;
  const urgency = s.is_breaking || signals.has('breaking') ? 1 : signals.has('deadline') ? 0.7 : signals.has('launch') || signals.has('rollout') ? 0.3 : 0;

  let raw =
    WEIGHTS.credibility * credibility +
    WEIGHTS.corroboration * corroboration +
    WEIGHTS.category * category +
    WEIGHTS.opportunity * opportunity +
    WEIGHTS.urgency * urgency;

  const penalties = [];
  if (signals.has('rumour')) { raw -= 0.08; penalties.push('Unconfirmed / rumour language'); }
  if (s.best_tier >= 4) { raw -= 0.1; penalties.push('Unverified source tier'); }

  const importance = Math.max(0, Math.min(100, Math.round(raw * 1000) / 10));

  const reasons = [];
  if (s.best_tier === 1) reasons.push('Primary source (official announcement or record)');
  else if (s.best_tier === 2) reasons.push('Established publisher');
  if (s.publisher_count >= 2) reasons.push(`Covered by ${s.publisher_count} independent publishers`);
  if (signals.has('deadline')) reasons.push('Time-sensitive: has a deadline');
  if (signals.has('credits')) reasons.push('Free credits on offer');
  else if (signals.has('opportunity')) reasons.push('Programme or offer you can apply for');
  else if (signals.has('free')) reasons.push('Something is now free');
  if (signals.has('early_access')) reasons.push('Early access or limited rollout');
  if (s.is_breaking) reasons.push('Breaking: multiple publishers within hours');
  else if (signals.has('breaking')) reasons.push('Flagged as breaking by the publisher');

  return {
    importance,
    breakdown: {
      credibility: round(credibility), corroboration: round(corroboration), category: round(category),
      opportunity: round(opportunity), urgency: round(urgency), weights: WEIGHTS, reasons, penalties,
    },
  };
}

const round = (n) => Math.round(n * 100) / 100;

/** Half-life (hours) applied at query time. */
export const RECENCY_HALF_LIFE_HOURS = 18;

/** SQL expression ranking published stories by importance with recency decay. */
export const HOT_RANK_SQL = `(s.importance * power(0.5, greatest(0, extract(epoch from (now() - s.last_source_at))) / 3600.0 / ${RECENCY_HALF_LIFE_HOURS}))`;

export function recencyFactor(date, now = new Date()) {
  const hours = Math.max(0, (now - new Date(date)) / 3600000);
  return Math.pow(0.5, hours / RECENCY_HALF_LIFE_HOURS);
}

/** Verification status & confidence derived from the evidence attached to a story. */
export function deriveVerification({ best_tier, publisher_count, current }) {
  if (current === 'disputed' || current === 'corrected') {
    return { verification_status: current, confidence: current === 'disputed' ? 'low' : 'medium' };
  }
  let verification_status = 'single_source';
  if (best_tier === 1) verification_status = 'primary_confirmed';
  else if (publisher_count >= 2) verification_status = 'corroborated';
  else if (best_tier >= 4) verification_status = 'unverified';

  let confidence = 'medium';
  if (verification_status === 'primary_confirmed' || publisher_count >= 3) confidence = 'high';
  else if (verification_status === 'unverified' || best_tier >= 3) confidence = 'low';
  return { verification_status, confidence };
}

/**
 * Publication rules:
 *  - tier 1–2 sources publish automatically;
 *  - tier 3 (expert/community) publishes, labelled single-source / low confidence;
 *  - tier 4 (social/unverified) never publishes on its own; it needs a tier ≤ 3
 *    corroborating source, otherwise it waits in the editorial queue.
 */
export function publicationDecision({ best_tier }) {
  return best_tier <= 3 ? 'published' : 'draft';
}
