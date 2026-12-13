# RocNews — Security, Privacy & Legal Risk Checklist

Status key: ✅ implemented and tested · 🟡 implemented, not fully tested · ⏳ planned · ⚖️ needs owner / counsel decision.

## 1. Application security

| Control | Status | Where / evidence |
|---|---|---|
| Row Level Security on every table; user data only via `withUser()` as role `authenticated` | ✅ | `db/migrations/0003_rls.sql`; `tests/integration/rls.test.js` (cross-user read/update/delete/insert, drafts, internal tables); E2E "another user cannot see my collection" |
| Least-privilege grants (`revoke all`, column grants on `sources` and `profiles`) | ✅ | RLS migration; tests assert *permission denied* |
| Users cannot assign themselves a role | ✅ | No `update(role)` grant; tested |
| `ADMIN_EMAILS` promotes only **verified** emails (`auth.users.email_confirmed_at`) | ✅ | `lib/auth/index.js`; `tests/integration/admin-promotion.test.js`. Local sign-ups are unverified, so local mode uses `npm run admin:grant` |
| Staff/admin routes hidden (404) and every staff action audit-logged | ✅ | `requireStaff`/`requireAdmin`; `audit_logs`; E2E admin + public "staff areas hidden" |
| CSRF | ✅ | Next.js server actions (origin-checked POST); no state-changing GET except the bearer-protected cron route |
| Input validation | ✅ | zod in server actions and route handlers; DB check constraints |
| XSS from third-party content | ✅ | All source text reduced to plain text (`stripHtml`), rendered as React text; only `http(s)` URLs become links (`isSafeHttpUrl`); unit-tested |
| Security headers (CSP, HSTS, X-Frame-Options DENY, nosniff, Referrer-Policy, Permissions-Policy) | ✅ | `next.config.mjs` |
| Nonce-based CSP (remove `'unsafe-inline'` for scripts) | ⏳ | Needs Next.js nonce middleware; tracked |
| Passwords (local provider) | ✅ | scrypt (N=16384, r=8, p=1), timing-safe compare, dummy-hash compare for unknown emails, 10-char minimum |
| Sessions (local provider) | ✅ | HS256 JWT in `httpOnly`, `secure` (prod), `SameSite=Lax` cookie; a password change invalidates old sessions (`pv` claim) |
| Supabase sessions | 🟡 | `@supabase/ssr` + `getClaims()`, refreshed in `proxy.js`. **Not tested end-to-end** (no Supabase project yet) |
| Open-redirect protection | ✅ | `safeNext()` (unit-tested) on every `next` parameter |
| Rate limiting (sign-up 5/h/IP, sign-in 30/10 min/IP + 10/10 min/email, reset 5/h, Ask 8/h anon · 30/h user, search 60/min, reports 8/h) | ✅ | DB-backed fixed window; keys HMAC-SHA256-hashed with `SESSION_SECRET`; fails **open** if the DB errors (availability over strictness) |
| Account enumeration | ✅ | Generic sign-in and reset responses |
| Cron endpoint | ✅ | Bearer `CRON_SECRET` (16+ chars), timing-safe comparison, excluded from the session proxy |
| Secrets | ✅ | Server-only env vars; `.env*` git-ignored; nothing secret prefixed `NEXT_PUBLIC_`; CI uses throwaway values |
| Dependency hygiene | ⏳ | Enable Dependabot / `npm audit` in CI after the repository exists |
| Account deletion | ✅ | `deleteAccount` removes `auth.users` (cascades user data), audit-logged; refused while a renewing subscription is active (cancel first) |
| Payment webhooks | ✅ | Standard Webhooks signature verified on the raw body (±5 min replay window); each webhook id stored once; out-of-order events ignored by timestamp; `tests/unit/billing.test.js`, `tests/integration/billing-devices-push.test.js`. Card details never touch RocNews (Dodo hosts checkout) |
| Paywall | 🟡 | `requireReader` on every reading page and `readerAccessForApi` on APIs; sitemap lists only public pages when on. Real Dodo checkout not yet tested |
| One device per account | ✅ | Signed `httpOnly` device cookie (HS256, `SESSION_SECRET`); one active row in `user_devices`; 5 new devices per 30 days; advisory lock against races; staff exempt; integration-tested |
| Push alerts | ✅ | VAPID keys server-only (public key exposed by design); endpoints must be HTTPS with no credentials; same-origin check on subscribe; payload carries only a title, short text and a site-relative link |

## 2. AI-specific risks

| Risk | Mitigation | Status |
|---|---|---|
| Prompt injection via retrieved articles | Sources passed as quoted data in `<source>` blocks; forged tags and control characters neutralised; system prompt forbids following embedded instructions | ✅ unit-tested sanitiser; ⏳ adversarial evals once a key is configured |
| Fabricated citations | Citations validated against the retrieved set; invalid indices dropped | ✅ unit-tested |
| Hallucinated facts | Output separates facts / inference / uncertainty / missing data; every fact must cite; "AI-assisted" label; extractive fallback | 🟡 schema enforced; quality not evaluated without a key |
| Refusals | Server-side refusal fallback (`fallbacks: "default"`) enabled; the deterministic fallback covers any failure | 🟡 untested without a key |
| Cost runaway | `AI_ENRICH_LIMIT`, Ask rate limits, prompt caching of the system prompt | ✅ |

## 3. Content, copyright & publisher terms ⚖️

- RocNews stores and shows only **headline, link, date and a short snippet** (≤ 600 characters stored, about 300 shown), always attributed and linked. No publisher's full text is stored or shown. The full story on a story page is RocNews's own writing: the AI reads up to three of the articles (fetched where robots.txt allows, used once and not stored) and writes original sentences, never more than six words in a row from a source, with every source credited and linked under it (2026-12-13, the owner asked for the whole story on one page). Story pictures (owner's decision, 2026-12-13): each story shows a picture of its own news, found with it: the company's own announcement picture (its page is a source, or a report links to it), else a report's feed image or share picture (og:image), else a captioned photo in a report. It is credited under the picture and loaded from their server with `referrerpolicy=no-referrer`. One picture is used on one story only (any size of it; a publisher's stock picture seen on two of its stories is retired), and a story with nothing of its own shows no picture, never an unrelated one. The pictures belong to the publishers and companies (see KNOWN-LIMITATIONS); `SHOW_PUBLISHER_IMAGES=false` turns them off. Editors can set or remove a story's picture in Admin → Editorial; that choice always shows. The freely licensed Wikimedia Commons photos are used only for the sections on the welcome page.
- robots.txt is honoured per host with a named user agent (`RocNewsBot`). Default-deny sites (e.g. The Register) are excluded.
- **Owner decision needed:** feed terms vary by publisher. Some (e.g. certain Indian outlets) permit personal, non-commercial use of RSS only. Before monetising, review each publisher's feed terms in the source directory and seek licences where needed (see `docs/research/02-source-directory.md`).
- Selling access: RocNews charges for its own service (ranking, alerts, summaries, tools), not for publishers' articles, which stay on the publishers' sites. Feeds marked non-commercial must still be reviewed or licensed before the paywall goes on.
- Product Hunt: feed is used for discovery (title + link) only; the API requires a commercial agreement.

## 4. Privacy ⚖️

- Personal data: email, optional display name and profile fields, preferences, bookmarks/collections/tracking/follows, notifications, corrections submissions. No third-party trackers or analytics.
- Rate-limit records store only HMAC hashes of IPs/emails, kept for 2 days.
- Payments: Dodo Payments is the merchant of record and holds card and billing details. RocNews stores the subscription status, period dates and the webhook events (personal details removed after 90 days, rows deleted after 1 year).
- Devices: browser name and platform, first and last seen time; previous devices deleted after 45 days. Push: the browser's push endpoint and keys only.
- Logs are structured JSON. Errors are logged without request bodies.
- `privacy` and `terms` pages exist but are **drafts that must be reviewed by counsel**, particularly for India's Digital Personal Data Protection Act 2023 (and its rules), and GDPR if you serve EU users. Appoint a grievance contact as required.

## 5. Operational

| Item | Status |
|---|---|
| Backups / PITR | ⚖️ Enable on Supabase before relying on user data |
| Monitoring | 🟡 `/api/health` (DB + ingest freshness); Admin → Jobs and Sources. Add an uptime monitor on `/api/health` |
| Error tracking | ⏳ Add Sentry (or similar) after the owner chooses a vendor |
| Incident contacts / takedowns | ✅ `/contact` page + corrections queue in Admin → Reports |
