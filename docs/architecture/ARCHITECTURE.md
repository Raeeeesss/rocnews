# RocNews — Architecture

RocNews is a **modular monolith**: one Next.js (App Router, JavaScript) application and one Postgres database.
Background work runs inside the same codebase, triggered by a protected scheduler endpoint.
There are no extra services to operate at launch, and the module boundaries make it straightforward to split out workers later.

## 1. System diagram

```mermaid
flowchart LR
  subgraph Sources["External sources (untrusted)"]
    RSS["Tech publisher RSS/Atom feeds<br/>and sitemaps (robots.txt honoured)"]
    APIs["HN · GitHub · Hugging Face · arXiv"]
    Opp["Official opportunity pages<br/>(change monitoring)"]
  end

  subgraph App["Next.js app (Vercel)"]
    Pages["Server-rendered pages<br/>app/**/page.js"]
    Actions["Server actions<br/>app/actions/*"]
    API["Route handlers<br/>/api/ask · /api/search · /api/health<br/>/api/push/* · /api/billing/webhook"]
    Cron["/api/cron/[job]<br/>Bearer CRON_SECRET"]
    Jobs["Job registry + locks<br/>lib/jobs"]
    Ingest["Ingestion pipeline<br/>lib/ingestion"]
    AI["AI layer (optional)<br/>lib/ai: Claude, structured output"]
  end

  subgraph DB["Postgres (Supabase)"]
    Content[("Content: stories, sources,<br/>opportunities, discoveries")]
    User[("User data: prefs, bookmarks,<br/>collections, tracking, follows,<br/>notifications, subscriptions,<br/>devices, push. RLS enforced")]
    Ops[("Ops: job_runs, job_locks, health,<br/>audit_logs, rate_limits")]
  end

  Scheduler["Supabase pg_cron (every minute)<br/>GitHub Actions (hourly backup)<br/>Vercel Cron (daily fallback)"] --> Cron
  Cron --> Jobs --> Ingest
  RSS & APIs --> Ingest
  Opp --> Jobs
  Ingest --> Content
  Jobs --> AI --> Content
  Pages --> Content
  Pages & Actions -->|withUser: role authenticated + JWT claims| User
  API --> AI
  Jobs --> Ops
  Resend["Resend (optional email)"]
  Jobs --> Resend
  Dodo["Dodo Payments<br/>(checkout, portal)"]
  Actions -->|checkout / portal link| Dodo
  Dodo -->|signed webhook| API
  PushSvc["Browser push services<br/>(Google, Apple, Mozilla)"]
  Jobs -->|VAPID-signed push| PushSvc
```

## 2. Modules (`lib/`)

| Module | Responsibility | Key exports |
|---|---|---|
| `db` | Connection pool; `withUser(id, fn)` / `asAnon(fn)` run a transaction as Postgres role `authenticated` / `anon` with JWT claims set, so **RLS is enforced by the database**, not by app code | `getSql`, `withUser`, `asAnon` |
| `auth` | Provider switch (`AUTH_PROVIDER=local\|supabase`), session handling, roles, `ADMIN_EMAILS` promotion of **verified** emails only; one active device per account (`auth/devices.js`) | `getCurrentUser`, `requireUser`, `requireStaff`, `requireAdmin`, `registerDevice`, `deviceSummary` |
| `access` | Who may read: paywall switch, subscription grants, device check. Pages call `requireReader`, APIs `readerAccessForApi` | `requireReader`, `readingAccess`, `readerAccessForApi` |
| `billing` | Dodo Payments client, plans, checkout and portal links, signed webhook handling, access rules per subscription status | `grantsAccess`, `availablePlans`, `verifyWebhook`, `handleWebhook` |
| `push` | Web Push (VAPID) delivery and the alert job: picks what each reader should be told, groups it into one push, removes dead endpoints | `pushToUser`, `runPushAlerts`, `composePush` |
| `ingestion` | Fetch (robots.txt, ETag, backoff) → parse → normalise → dedupe (canonical URL hash) → classify → entities → cluster → score → publish rules; story pictures (feed image, then article og:image) | `runIngest`, `ingestSource`, `classify`, `scoreStory`, `runImageLookup` |
| `opportunities` | Status computed at read time (`effectiveStatus` ≡ SQL `opportunity_effective_status`), candidate extraction from news, official-page change monitoring, deadline reminders | `effectiveStatus`, `extractOpportunitySignals` |
| `ai` | Claude calls with structured (zod) output, refusal fallback, prompt-injection hardening, citation validation; every feature has a deterministic fallback | `generateStructured`, `askRocNews`, `runEnrichment` |
| `ask` | Intent parsing + retrieval over RocNews data only (works without AI) | `parseIntent`, `retrieve` |
| `brief` | Daily brief (10 sections), repeat suppression | `runDailyBrief` |
| `notifications` | In-app notifications: keyword matches, act-now stories, followed companies, launches (opt-in), breaking, tracking and status changes; dedupe keys; paying readers only when the paywall is on | `runStoryNotifications`, `matchKeyword` |
| `jobs` | Registry, intervals, `job_locks`, `job_runs`, retention/maintenance, email digest | `runJob`, `runDueJobs` |
| `data` | Read models for pages (public reads filtered to published rows; user reads via `withUser`) | `listStories`, `forYouStories`, … |
| `security` | DB-backed fixed-window rate limiter with HMAC-hashed keys; same-origin check for JSON APIs | `rateLimit`, `clientIp`, `isSameOrigin` |

## 3. Request paths

- **Public pages** are server-rendered on every request (`dynamic = 'force-dynamic'`). Reads use the privileged connection, always filtered to `status = 'published'` in SQL. RLS on public tables adds defence in depth.
- **Signed-in reads and writes** (bookmarks, collections, tracking, follows, preferences, notifications) go through `withUser`, so a bug in a query cannot leak another user's rows. `tests/integration/rls.test.js` checks this.
- **Mutations** are Next.js server actions (CSRF-safe by design). They validate input, check the role themselves, and write `audit_logs` for every staff action.
- **Reader gate.** With `PAYWALL_ENABLED=true`, every reading page calls `requireReader()`: visitors see the sales page, signed-in readers without an active subscription go to `/pricing`, and a reader on a device that is no longer the active one goes to `/device` or sign-in. Public pages (home landing, pricing, about, legal, sign-in) stay open.
- **Admin** routes call `requireStaff()` / `requireAdmin()`, which return 404 (not 403) for everyone else.

## 4. Background jobs

`GET /api/cron/tick` (Bearer `CRON_SECRET`) runs every job whose interval has elapsed, within a time budget.
Each job takes a row lock in `job_locks` (`locked_until`), so overlapping triggers are safe, and records a `job_runs` row.

| Job | Interval | What it does |
|---|---|---|
| `ingest` | 1 min | Fetch due sources (each about hourly on Hobby, `MIN_FETCH_MINUTES`; fetch times spread through the hour; unchanged feeds not parsed), create/cluster stories, discoveries, opportunity candidates (keeps each feed item's picture) |
| `images` | 10 min | For recent stories without a picture, read the best source's article page (robots.txt honoured, first 400 KB) and store its og:image/twitter:image; retire generic banners |
| `notifications` | 1 min | Keyword, act-now, followed-entity, launch and breaking notifications |
| `push` | 1 min | Each new story is its own push, one per reader per minute (catch-up when many wait); alerts at once; quiet minutes skipped (no VAPID keys: skipped) |
| `recheck` | 60 min | One-off re-checks of older stories (technology check, World tag); stop by themselves |
| `enrich` | 30 min | AI synthesis for top stories (skipped without `GEMINI_API_KEY` or `ANTHROPIC_API_KEY`) |
| `opportunity_status` | 60 min | Record status transitions (computed status vs last recorded) |
| `daily_brief` | 120 min | Build today's brief once per edition |
| `email_digest` | 60 min | Daily digest at 01–02 UTC (skipped without `RESEND_API_KEY`) |
| `deadline_reminders` | 6 h | Reminders N days before tracked deadlines |
| `opportunity_monitor` | 12 h | Fetch official pages, diff hashes, flag changes for review |
| `maintenance` | 24 h | Retention clean-up (see DATABASE.md) |

Intervals are the minimum gap between runs; a job only runs as often as `tick` is called. Triggers: Supabase pg_cron every minute
(SQL in `docs/operations/BILLING-AND-ALERTS.md` §5), GitHub Actions hourly as a backup (`.github/workflows/jobs.yml`),
plus Vercel Cron daily as a fallback (Vercel Hobby only allows daily crons). On a server that stays running (your own computer, a VPS,
Docker), `RUN_SCHEDULER=true` starts a built-in timer (`instrumentation.js` → `lib/jobs/scheduler.js`) that runs the same due-jobs check
every minute; it refuses to start on Vercel, whose functions sleep between requests. The CLI `npm run jobs:run -- tick` runs jobs once by hand.

## 5. Trust & safety design

- **Untrusted input.** Feed and page content is reduced to plain text (`lib/text.stripHtml`) and rendered only as React text nodes. Nothing from a source is rendered as HTML.
- **Prompt injection.** Sources go to the model as quoted data inside `<source>` elements. Forged tags are neutralised, and the system prompt forbids following embedded instructions. Citations are validated against the retrieved set before display.
- **No fabrication.** Missing AI, email, payment or push providers produce explicit "not configured" states. Opportunity status is computed from deadlines on every read, so an expired programme can never show as open.
- **Isolation.** RocNews has its own repository, database, auth, environment variables and deployment. Nothing connects to other Rocduert systems.
