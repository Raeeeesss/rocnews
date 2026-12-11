#!/usr/bin/env node
/**
 * Regenerates docs/research/02-source-directory.md from db/seed/sources.js so the
 * document can never drift from the registry the code actually uses.
 *   node scripts/gen-source-directory.mjs
 */
import { writeFileSync } from 'node:fs';
import { SOURCES, sourceDefaults } from '../db/seed/sources.js';

const TIERS = {
  1: 'Official / primary: the organisation’s own announcements, government bodies, papers',
  2: 'Established news organisations and specialist publications',
  3: 'Expert, community and aggregator signal',
  4: 'Social / unverified: discovery only, never establishes a fact on its own',
};
const esc = (s) => String(s ?? '').replace(/\|/g, '\\|');
const rows = SOURCES.map((s) => ({ ...s, ...sourceDefaults(s) }));
const active = rows.filter((s) => s.isActive !== false);
const count = (key) => Object.entries(active.reduce((m, s) => ((m[s[key]] = (m[s[key]] || 0) + 1), m), {})).sort((a, b) => b[1] - a[1]);

let md = `# RocNews — Source Directory

_Generated from \`db/seed/sources.js\` by \`node scripts/gen-source-directory.mjs\`. Do not edit by hand._

Feed URLs marked active were fetched successfully (HTTP 200 with parseable items) on 2026-12-10.
RocNews stores only the headline, link, publication date and a short publisher-provided snippet per item,
always links to the original, and honours each site's robots.txt. Full articles are never stored or reproduced.

## Tier model

| Tier | Meaning | Publication rule |
|---|---|---|
| 1 | ${TIERS[1]} | Publishes automatically; can confirm a story on its own |
| 2 | ${TIERS[2]} | Publishes automatically; two independent publishers = corroborated |
| 3 | ${TIERS[3]} | Publishes, labelled single-source / low confidence until corroborated |
| 4 | ${TIERS[4]} | Never publishes alone: waits in the editorial queue for a tier ≤ 3 source |

## Summary

- **${rows.length}** sources in the registry, **${active.length}** active, **${rows.length - active.length}** inactive (reasons below).
- By tier: ${count('tier').map(([k, v]) => `tier ${k}: ${v}`).join(' · ')}
- By region: ${count('region').map(([k, v]) => `${k}: ${v}`).join(' · ')}
- By kind: ${count('kind').map(([k, v]) => `${k}: ${v}`).join(' · ')}

**Region scope.** \`section\` feeds (e.g. a Kerala section) tag every item with their region.
\`mixed\` feeds (an Indian outlet's top stories) tag India/Kerala only when the item itself mentions it;
otherwise the item is treated as global.

`;

const byCat = {};
for (const s of rows) (byCat[s.category] ||= []).push(s);
for (const cat of Object.keys(byCat).sort()) {
  md += `## ${cat}\n\n| Source | Publisher | Tier | Region (scope) | Kind | Every | Status |\n|---|---|---|---|---|---|---|\n`;
  for (const s of byCat[cat].sort((a, b) => a.tier - b.tier || a.name.localeCompare(b.name))) {
    const status = s.isActive === false ? `inactive: ${esc(s.notes || 'see registry')}` : s.notes ? `active (${esc(s.notes)})` : 'active';
    md += `| [${esc(s.name)}](${s.homepageUrl}) | ${esc(s.publisher)} | ${s.tier} | ${s.region} (${s.regionScope}) | ${s.kind} | ${s.interval} min | ${status} |\n`;
  }
  md += '\n';
}
md += `## Adding a source

1. Confirm the publisher permits automated access (robots.txt, terms) and that a feed or documented API exists.
2. Add an entry to \`db/seed/sources.js\` with an honest tier, then run \`npm run db:seed\` and \`node scripts/gen-source-directory.mjs\`.
3. Run \`npm run jobs:run -- ingest --slugs=<slug> --force\` and check the result in Admin → Sources.
`;
writeFileSync('docs/research/02-source-directory.md', md);
console.log(`Wrote docs/research/02-source-directory.md (${rows.length} sources, ${active.length} active)`);
