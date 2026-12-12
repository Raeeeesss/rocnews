# RocNews — Testing Report

_Latest run: 2026-12-11, for the IT-only relaunch (subscriptions, one-device rule, push alerts). Run locally on Windows 11, Node 24.7, embedded Postgres 17, against a **local** database only. The relaunch has not yet been deployed, so the production rows in section 1b are from the first launch (commit `3faf306`). Local commands are reproducible with `docs/operations/SETUP.md`._

## 1a. Results: IT relaunch (local)

| Suite | Command | Result |
|---|---|---|
| Lint | `npm run lint` | **0 errors, 0 warnings** |
| Unit (13 files) | `npm test` | **100 passed** |
| Integration (5 files, real Postgres, RLS enforced) | `npm test` (needs `DATABASE_URL_TEST`) | **30 passed** (130 tests in total) |
| End-to-end (Playwright, Chromium; desktop + Pixel 7 for public pages) | `npm run build && npx playwright test` | **23 passed** |
| Production build | `npm run build` | Succeeds; new routes `/pricing`, `/refunds`, `/device`, `/account/billing`, `/api/billing/*`, `/api/push/*` |
| Fresh database | `db:migrate` on an empty Postgres 17 | 5 migrations apply cleanly (including `0005_it_pivot_subscriptions_devices_push.sql`) |
| Seed + live ingestion | `db:seed`, `jobs:run -- ingest --force` | 9 tech categories, 77 sources (75 active), 17 opportunities; **75/75 sources fetched, 0 errors**; 805 published stories |
| Manual browser checks (paywall on) | Playwright screenshots, desktop and mobile | Visitor landing, pricing, sign-up → pricing, billing page, reader home, story page, preferences/alerts; a second device signing in logs the first one out; a browser without a device cookie is sent to `/device` |

## 1b. Results: first launch (production, commit `3faf306`)

| Suite | Command | Result |
|---|---|---|
| Lint | `npm run lint` | **0 errors, 0 warnings** |
| Unit (10 files) | `npm test` | **59 passed** |
| Integration (4 files, real Postgres, RLS enforced) | `npm test` (needs `DATABASE_URL_TEST`) | **15 passed** |
| End-to-end (Playwright, Chromium; desktop + Pixel 7 for public pages) | `npm run build && npx playwright test` | **19 passed** |
| Production build | `npm run build` | Succeeds, including with **no** `.env.local` (as in CI) |
| Live ingestion | `npm run jobs:run -- ingest --force` | 69 sources, **0 failures**: 1,446 items → 1,308 stories, 169 discoveries in about 17 s |
| All scheduled jobs | `npm run jobs:run -- tick` | All ran; `enrich`, `sports_sync` (removed in the relaunch) and `email_digest` correctly reported *not configured* (no keys) |
| HTTP smoke test | curl against `next start` | All public pages 200; unknown sport, story or draft opportunity 404; `/admin` 404 for anonymous visitors; personal pages 307 → sign-in; health, search, sitemap, robots, manifest and icon 200 |
| CI (GitHub Actions) | `.github/workflows/ci.yml` on push | Install, lint, migrate a fresh Postgres 17, unit + integration tests, build: **all passed** (first run on `e8587c8`) |
| Supabase (production DB) | `db:migrate`, `db:seed`, `jobs:run -- ingest --force`, `jobs:run -- tick --force` | 4 migrations applied to an empty project; 17 categories, 77 sources, 100 entities, 17 opportunities; **69/69 sources fetched, 0 errors**: 1,436 items → 1,266 stories, 166 discoveries; 9 scheduled jobs succeeded; a second ingest added 0 rows (idempotent) |
| Live site (Vercel, `bom1`) | curl + Playwright against https://rocnews-app.vercel.app | Public pages 200 in 0.2–1.1 s; draft opportunity 404; `/api/cron/tick` 401 without the secret, 200 with it; sign-in with an unknown address reaches Supabase Auth and shows "Email or password is incorrect."; no browser console errors |

## 2. What the tests cover

**Unit** (`tests/unit/`): plain-text extraction and entity decoding (including encoded-markup XSS), word-boundary truncation, slugs,
URL safety and canonicalisation for dedupe; robots.txt (grouped agents, longest match, wildcards, `$`, 404 = allow,
5xx and network error = disallow, default-deny sites); RSS 2.0 / Atom / RDF parsing and dates; classification (tech category refinement,
non-tech filtering, section vs mixed region scope, signals, maturity); clustering and the entity matcher; importance scoring
(no popularity input, penalties, explanations), verification labels, and the tier-4 no-auto-publish rule; opportunity status rules
(expired is never open, rolling, upcoming, deadline-soon boundaries); opportunity candidate detection and deadline guessing;
prompt-injection sanitiser, source rendering, citation validation; Ask intent parsing; sitemap source options; scrypt passwords and policy; open-redirect guard.
Billing (`billing.test.js`): who has access in each subscription state (active, cancelled until period end, past due, on hold, expired);
mapping Dodo events to subscription rows; webhook signature checks (valid, tampered body, wrong key, replayed or too old, missing headers).
Alerts (`push-alerts.test.js`): keyword matching (including `C++`), keyword parsing, alert levels, which stories qualify for a push,
grouping several alerts into one push ("+N more"), and push endpoint safety (HTTPS only, no credentials, length limit).

**Integration** (`tests/integration/`, refuses to run unless the database name ends in `_test`):
- `rls.test.js`: cross-user read/update/delete/insert are blocked by Postgres; users cannot grant themselves roles; drafts are hidden from anon and readers but visible to staff; internal tables, hidden source columns and `hit_rate_limit` are denied; correction reports cannot impersonate a user or be pre-resolved.
- `opportunity-status.test.js`: SQL `opportunity_effective_status()` and JS `effectiveStatus()` agree on 300+ combinations, including the 7-day and "now" boundaries.
- `pipeline.test.js`: the real pipeline (with only the network adapter mocked) clusters two publishers into one corroborated story, keeps a tier-4 item as a draft invisible to the public, skips stale and `javascript:` items, is **idempotent** on re-runs, dedupes the same article across sources by canonical URL, and records source health.
- `admin-promotion.test.js`: `ADMIN_EMAILS` never promotes an unverified or mismatched email; it promotes a verified one (case-insensitive) and audit-logs the promotion.
- `billing-devices-push.test.js`: **webhooks** (applied once; duplicate and out-of-order events ignored; expiry removes access; cancellation keeps access until the period ends; a newer subscription supersedes an older one; matching by customer email; unmatched and payment-only events ignored); **devices** (signing in on a second device logs out the first; signing out and back in on the same browser does not use a switch; the limit after 5 switches in 30 days; the old device's push subscription is removed; staff are exempt); **alerts** (keyword and "act now" notifications only for paying readers and only in their chosen categories; several alerts grouped into one push; no second push for the same story; the "important" level; dead push endpoints (410) deleted; lapsed readers and readers with alerts off get nothing).

**End-to-end** (`tests/e2e/`): public pages and navigation on desktop and mobile; opportunity filters; search; drafts and staff areas hidden;
pricing, refunds and terms explain the subscription; removed sections (`/sports`, `/kerala`) redirect into the tech feed;
push and billing APIs refuse cross-site and unauthenticated calls; sign-up → onboarding preset → For You with "why you're seeing this";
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
| **Production outage on first deploy:** every database page hung until Vercel's 300 s timeout (504). postgres.js pipelines queued queries on one connection; Supabase's transaction pooler (Supavisor) answers only the first, so the 3-connection pool jammed for good once a few visitors arrived together | Live smoke test; reproduced locally (6 concurrent requests froze the server; 30 queries on 3 connections: 3 done, 27 hung) | `max_pipeline: 1` when `DATABASE_POOLER=true` (30/30 in about 1 s); unit test; same setting in `seed` and `admin:grant`. Functions moved to `bom1` next to the Mumbai database |

**Found while testing the IT relaunch (all fixed before commit):**

| Defect | Found by | Fix |
|---|---|---|
| Saving Preferences would silently switch off "act now" and keyword alerts (their boxes showed unticked for existing readers) | Manual check of the preferences page | Form uses the same defaults as the server; migration 0005 back-fills the stored settings |
| Signing out and back in on the same phone used up one of the 5 monthly device switches | Integration test | The same browser is recognised and re-activated instead of counted as new |
| A reader could delete their account while a renewing subscription kept charging them | Review of the account page | Deletion is refused until the subscription is cancelled |
| A reader who already had access could start a second checkout and pay twice | Review of the checkout action | Covered readers are sent to their billing page |
| Keyword alert `C++` never matched "C++26" | Unit test | Word boundaries apply only next to letters and digits |
| A push alert could be skipped when a story was saved in the same millisecond as the alert run | Flaky integration test (1 in 3 runs) | The time upper bound was removed; 3/3 runs pass |
| Too many stories were labelled "Breaking" | Reading the live feed after ingestion | Stricter rule: 4+ publishers within 3 hours, or 3+ with a tier-1 source; research excluded |
| Home page repeated the same story in Top stories, For you and the section blocks | Manual check | Each story is shown once |
| Visitors (not signed in) saw the reader sidebar on the sales page | Manual check | Sidebar and tab bar hidden for visitors |

## 4. Not tested (honest gaps)

| Area | Why | What it takes |
|---|---|---|
| Supabase Auth: sign-up confirmation email, signed-in sessions via `@supabase/ssr`, password reset | Needs a real inbox; the built-in mailer only delivers to the project team's addresses | Owner signs up on the live site with their own address, confirms, signs in; then custom SMTP for public sign-up |
| AI features (explainers, AI answers) against the real Gemini API | No `GEMINI_API_KEY` (unit tests use a mocked Google server) | Add a key; build a small eval set (faithfulness, citations, injection resistance) |
| Real Dodo Payments checkout, webhook delivery and customer portal | No Dodo account or keys yet; tests use locally signed events | Create a Dodo test-mode account, products and webhook; buy once in test mode; then set `PAYWALL_ENABLED=true` (`docs/operations/BILLING-AND-ALERTS.md`) |
| Push alerts on real phones and desktops | Tested with a mocked push service only | Add the VAPID keys on Vercel; enable alerts on Android Chrome, desktop Chrome/Edge and an iPhone with RocNews added to the Home Screen; press "Send test alert" |
| The relaunch on the live site | Not deployed yet | Push to GitHub, apply migration 0005 + seed to Supabase, deploy, then repeat the smoke checklist in DEPLOYMENT.md |
| Email digest (Resend) | No key / verified domain | Add `RESEND_API_KEY` + domain; trigger `email_digest` in its 01–02 UTC window |
| GitHub Actions 15-minute job workflow | Waits for the repository variable `ROCNEWS_URL` and secret `CRON_SECRET` | Set both; check the first scheduled run |
| Vercel daily cron (03:00 UTC) | Deployed after the last 03:00 UTC run | Check Admin → Jobs the next day |
| Load and performance | Out of scope for this phase | k6/Artillery against a preview; see COSTS-AND-SCALING.md |
| Accessibility audit | Built to WCAG 2.2 AA intent (landmarks, focus, labels, contrast tokens), but not audited | Run axe/Lighthouse and a screen-reader pass |
| Cross-browser | Chromium only | Add Firefox/WebKit Playwright projects |
