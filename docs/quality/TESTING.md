# RocNews — Testing Report

_Run on 2026-12-11, Windows 11, Node 24.7, local embedded Postgres 17. Commands and results are reproducible with `docs/operations/SETUP.md`._

## 1. Results

| Suite | Command | Result |
|---|---|---|
| Lint | `npm run lint` | **0 errors, 0 warnings** |
| Unit (9 files) | `npm test` | **56 passed** |
| Integration (4 files, real Postgres, RLS enforced) | `npm test` (needs `DATABASE_URL_TEST`) | **15 passed** |
| End-to-end (Playwright, Chromium; desktop + Pixel 7 for public pages) | `npm run build && npx playwright test` | **19 passed** |
| Production build | `npm run build` | Succeeds, including with **no** `.env.local` (as in CI) |
| Live ingestion | `npm run jobs:run -- ingest --force` | 69 sources, **0 failures**: 1,446 items → 1,308 stories, 169 discoveries in about 17 s |
| All scheduled jobs | `npm run jobs:run -- tick` | All ran; `enrich`, `sports_sync` and `email_digest` correctly reported *not configured* (no keys) |
| HTTP smoke test | curl against `next start` | All public pages 200; unknown sport, story or draft opportunity 404; `/admin` 404 for anonymous visitors; personal pages 307 → sign-in; health, search, sitemap, robots, manifest and icon 200 |

## 2. What the tests cover

**Unit** (`tests/unit/`): plain-text extraction and entity decoding (including encoded-markup XSS), word-boundary truncation, slugs,
URL safety and canonicalisation for dedupe; robots.txt (grouped agents, longest match, wildcards, `$`, 404 = allow,
5xx and network error = disallow, default-deny sites); RSS 2.0 / Atom / RDF parsing and dates; classification (category refinement,
sports, section vs mixed region scope, signals, maturity); clustering and the entity matcher; importance scoring
(no popularity input, penalties, explanations), verification labels, and the tier-4 no-auto-publish rule; opportunity status rules
(expired is never open, rolling, upcoming, deadline-soon boundaries); opportunity candidate detection and deadline guessing;
prompt-injection sanitiser, source rendering, citation validation; Ask intent parsing; sports provider mappers
(no invented scores); scrypt passwords and policy; open-redirect guard.

**Integration** (`tests/integration/`, refuses to run unless the database name ends in `_test`):
- `rls.test.js`: cross-user read/update/delete/insert are blocked by Postgres; users cannot grant themselves roles; drafts are hidden from anon and readers but visible to staff; internal tables, hidden source columns and `hit_rate_limit` are denied; correction reports cannot impersonate a user or be pre-resolved.
- `opportunity-status.test.js`: SQL `opportunity_effective_status()` and JS `effectiveStatus()` agree on 300+ combinations, including the 7-day and "now" boundaries.
- `pipeline.test.js`: the real pipeline (with only the network adapter mocked) clusters two publishers into one corroborated story, keeps a tier-4 item as a draft invisible to the public, skips stale and `javascript:` items, is **idempotent** on re-runs, dedupes the same article across sources by canonical URL, and records source health.
- `admin-promotion.test.js`: `ADMIN_EMAILS` never promotes an unverified or mismatched email; it promotes a verified one (case-insensitive) and audit-logs the promotion.

**End-to-end** (`tests/e2e/`): public pages and navigation on desktop and mobile; opportunity filters; search; drafts and staff areas hidden;
sports shows no simulated scores without a provider; sign-up → onboarding preset → For You with "why you're seeing this";
bookmark, track, follow, collection; **another user gets 404 for my collection**; preferences save and sign out;
admin dashboard, sources, editorial, opportunities, and running a job from the admin panel.

## 3. Defects found by testing and fixed

| Defect | Found by | Fix |
|---|---|---|
| **Privilege escalation:** `ADMIN_EMAILS` promoted any account whose *claimed* email matched, and local sign-ups were marked as verified, so anyone could register an unclaimed admin address | Security review while documenting env vars | Promotion now requires `auth.users.email_confirmed_at`; local sign-ups are unverified; operators use `npm run admin:grant`; integration test added |
| "Preferences saved" confirmation never appeared (the form remounted after save and lost its state) | E2E | State lifted out of the keyed form |
| `truncate()` dropped the last whole word when the cut fell exactly on a word boundary | Unit | Boundary check |
| Every Vitest suite failed when the terminal's drive letter was lowercase (`c:\`): `vitest` was loaded twice | Intermittent CI-style failures | `scripts/vitest.mjs` normalises the cwd; verified with a forced lowercase cwd |
| E2E RLS test read the URL before client navigation finished (false alarm, but it masked the real check) | E2E | Waits for the collection URL; the server returns 404 for another user's collection (also verified with a forged session for a second user) |
| Ask AI failures were swallowed without a log line | Review | `log.warn('ask.ai_failed')` |

## 4. Not tested (honest gaps)

| Area | Why | What it takes |
|---|---|---|
| Supabase Auth (sign-up confirmation, sessions via `@supabase/ssr`, password reset) | No Supabase project/credentials | Create the project, run E2E against a preview with `AUTH_PROVIDER=supabase` |
| AI features (enrichment, AI answers, refusal fallback) | No `ANTHROPIC_API_KEY` | Add a key; build a small eval set (faithfulness, citations, injection resistance) |
| football-data.org sync; CricketData adapter | No keys | Add keys; run `npm run jobs:run -- sports_sync` |
| Email digest (Resend) | No key / verified domain | Add `RESEND_API_KEY` + domain; trigger `email_digest` in its 01–02 UTC window |
| GitHub Actions workflows | No repository yet | Push the repo; CI runs on the first PR |
| Vercel deployment, cron, function limits | Not deployed (needs owner confirmation) | Follow DEPLOYMENT.md |
| Load and performance | Out of scope for this phase | k6/Artillery against a preview; see COSTS-AND-SCALING.md |
| Accessibility audit | Built to WCAG 2.2 AA intent (landmarks, focus, labels, contrast tokens), but not audited | Run axe/Lighthouse and a screen-reader pass |
| Cross-browser | Chromium only | Add Firefox/WebKit Playwright projects |
