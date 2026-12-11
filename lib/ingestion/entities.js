import { escapeRegExp } from '../text.js';

/**
 * Dictionary-based entity matcher. Terms containing an uppercase letter match
 * case-sensitively ("Apple" ≠ "apple"); all-lowercase terms match
 * case-insensitively. Word boundaries are Unicode-aware.
 *
 * @param {Array<{id:string, slug:string, name:string, kind:string, match_terms:string[]}>} entities
 */
export function buildEntityMatcher(entities) {
  const compiled = [];
  for (const e of entities) {
    const terms = (e.match_terms?.length ? e.match_terms : [e.name]).map((t) => t.trim()).filter((t) => t.length >= 2);
    const sensitive = terms.filter((t) => /[A-Z]/.test(t));
    const insensitive = terms.filter((t) => !/[A-Z]/.test(t));
    const parts = [];
    if (sensitive.length) parts.push(new RegExp(`(?<![\\p{L}\\p{N}])(?:${sensitive.map(escapeRegExp).join('|')})(?![\\p{L}\\p{N}])`, 'gu'));
    if (insensitive.length) parts.push(new RegExp(`(?<![\\p{L}\\p{N}])(?:${insensitive.map(escapeRegExp).join('|')})(?![\\p{L}\\p{N}])`, 'giu'));
    compiled.push({ entity: e, patterns: parts });
  }

  /** @returns {Array<{id:string, slug:string, kind:string, salience:number}>} */
  return function match(title, summary = '') {
    const found = [];
    for (const { entity, patterns } of compiled) {
      let inTitle = 0;
      let inBody = 0;
      for (const rx of patterns) {
        rx.lastIndex = 0;
        inTitle += (String(title).match(rx) || []).length;
        rx.lastIndex = 0;
        inBody += (String(summary).match(rx) || []).length;
      }
      if (inTitle + inBody > 0) {
        found.push({ id: entity.id, slug: entity.slug, kind: entity.kind, salience: Math.min(5, inTitle * 2 + inBody) });
      }
    }
    return found.sort((a, b) => b.salience - a.salience).slice(0, 8);
  };
}
