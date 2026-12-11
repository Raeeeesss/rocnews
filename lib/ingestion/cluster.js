import { titleTokens, properNouns } from '../text.js';
import { isSportsCategory } from './classify.js';

/**
 * Headline similarity for story clustering (no embeddings required).
 * Uses the overlap coefficient on significant tokens plus a proper-noun
 * agreement check, which is robust to publishers' differing headline styles
 * ("Japan rocked by 7.1 quake" vs "Earthquake of magnitude 7.1 hits Japan").
 */
export function headlineSimilarity(a, b) {
  const ta = titleTokens(a);
  const tb = titleTokens(b);
  if (!ta.length || !tb.length) return { score: 0, shared: 0, sharedProper: 0 };
  const setB = new Set(tb);
  const shared = ta.filter((t) => setB.has(t)).length;
  const pa = properNouns(a);
  const pb = properNouns(b);
  const sharedProper = [...pa].filter((p) => pb.has(p)).length;
  const score = shared / Math.min(ta.length, tb.length);
  return { score, shared, sharedProper };
}

export function isSameStory(sim) {
  if (sim.shared >= 4 && sim.score >= 0.5) return true;
  if (sim.shared >= 3 && sim.score >= 0.6 && sim.sharedProper >= 1) return true;
  if (sim.shared >= 2 && sim.score >= 0.8 && sim.sharedProper >= 2) return true;
  return false;
}

/**
 * Find the best existing story for an incoming item.
 * @param {{title:string, category:string}} item
 * @param {Array<{id:string, headline:string, category:string}>} candidates  recent stories (last ~72h)
 */
export function findClusterMatch(item, candidates) {
  const itemSports = isSportsCategory(item.category);
  let best = null;
  for (const c of candidates) {
    if (isSportsCategory(c.category) !== itemSports) continue;
    const sim = headlineSimilarity(item.title, c.headline);
    if (!isSameStory(sim)) continue;
    const rank = sim.score + sim.shared * 0.05 + sim.sharedProper * 0.05;
    if (!best || rank > best.rank) best = { story: c, rank, sim };
  }
  return best;
}
