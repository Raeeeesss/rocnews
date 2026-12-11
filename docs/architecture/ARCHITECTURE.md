# RocNews — Architecture

RocNews is a **modular monolith**: one Next.js (App Router, JavaScript) application and one Postgres database.
Background work runs inside the same codebase, triggered by a protected scheduler endpoint.
There are no extra services to operate at launch, and the module boundaries make it straightforward to split out workers later.

## 1. System diagram

```mermaid
flowchart LR
  subgraph Sources["External sources (untrusted)"]
    RSS["Publisher RSS/Atom feeds<br/>(robots.txt honoured)"]
    APIs["HN · GitHub · Hugging Face · arXiv"]
    Sports["football-data.org · CricketData<br/>(optional, keyed)"]
    Opp["Official opportunity pages<br/>(change monitoring)"]
  end

  subgraph App["Next.js app (Vercel)"]
    Pages["Server-rendered pages<br/>app/**/page.js"]
    Actions["Server actions<br/>app/actions/*"]
    API["Route handlers<br/>/api/ask · /api/search · /api/health"]
    Cron["/api/cron/[job]<br/>Bearer CRON_SECRET"]
    Jobs["Job registry + locks<br/>lib/jobs"]
    Ingest["Ingestion pipeline<br/>lib/ingestion"]
    AI["AI layer (optional)<br/>lib/ai: Claude, structured output"]
  end

  subgraph DB["Postgres (Supabase)"]
    Content[("Content: stories, sources,<br/>opportunities, discoveries, sports")]
    User[("User data: prefs, bookmarks,<br/>collections, tracking, follows,<br/>notifications. RLS enforced")]
    Ops[("Ops: job_runs, job_locks, health,<br/>audit_logs, rate_limits")]
  end

  Scheduler["GitHub Actions (15 min)<br/>+ Vercel Cron (daily)"] --> Cron
  Cron --> Jobs --> Ingest
  RSS & APIs --> Ingest
  Sports --> Jobs
  Opp --> Jobs
  Ingest --> Content
  Jobs --> AI --> Content
  Pages --> Content
  Pages & Actions -->|withUser: role authenticated + JWT claims| User
  API --> AI
  Jobs --> Ops
  Resend["Resend (optional email)"]
  Jobs --> Resend
```

## 2. Modules (`lib/`)

| Module | Responsibility | Key exports |
|---|---|---|
| `db` | Connection pool; `withUser(id, fn)` / `asAnon(fn)` run a transaction as Postgres role `authenticated` / `anon` with JWT claims set, so **RLS is enforced by the database**, not by app code | `getSql`, `withUser`, `asAnon` |
| `auth` | Provider switch (`AUTH_PROVIDER=local\|supabase`), session handling, roles, `ADMIN_EMAILS` promotion of **verified** emails only | `getCurrentUser`, `requireUser`, `requireStaff`, `requireAdmin` |
| `ingestion` | Fetch (robots.txt, ETag, backoff) → parse → normalise → dedupe (canonical URL hash) → classify → entities → cluster → score → publish rules | `runIngest`, `ingestSource`, `classify`, `scoreStory` |
| `opportunities` | Status computed at read time (`effectiveStatus` ≡ SQL `opportunity_effective_status`), candidate extraction from news, official-page change monitoring, deadline reminders | `effectiveStatus`, `extractOpportunitySignals` |
| `ai` | Claude calls with structured (zod) output, refusal fallback, prompt-injection hardening, citation validation; every feature has a deterministic fallback | `generateStructured`, `askRocNews`, `runEnrichment` |
| `ask` | Intent parsing + retrieval over RocNews data only (works without AI) | `parseIntent`, `retrieve` |
| `brief` | Daily brief (10 sections), repeat suppression | `runDailyBrief` |
| `sports` | Licensed provider sync; reports "not configured" instead of inventing data | `runSportsSync` |
| `notifications` | In-app notifications from follows, tracking and status changes; dedupe keys | `runNotifications` |
| `jobs` | Registry, intervals, `job_locks`, `job_runs`, retention/maintenance, email digest | `runJob`, `runDueJobs` |
| `data` | Read models for pages (public reads filtered to published rows; user reads via `withUser`) | `listStories`, `forYouStories`, … |
| `security` | DB-backed fixed-window rate limiter with HMAC-hashed keys | `rateLimit`, `clientIp` |

## 3. Request paths

- **Public pages** are server-rendered on every request (`dynamic = 'force-dynamic'`). Reads use the privileged connection, always filtered to `status = 'published'` in SQL. RLS on public tables adds defence in depth.
- **Signed-in reads and writes** (bookmarks, collections, tracking, follows, preferences, notifications) go through `withUser`, so a bug in a query cannot leak another user's rows. `tests/integration/rls.test.js` checks this.
- **Mutations** are Next.js server actions (CSRF-safe by design). They validate input, check the role themselves, and write `audit_logs` for every staff action.
- **Admin** routes call `requireStaff()` / `requireAdmin()`, which return 404 (not 403) for everyone else.

## 4. Background jobs

`GET /api/cron/tick` (Bearer `CRON_SECRET`) runs every job whose interval has elapsed, within a time budget.
Each job takes a row lock in `job_locks` (`locked_until`), so overlapping triggers are safe, and records a `job_runs` row.

| Job | Interval | What it does |
|---|---|---|
| `ingest` | 15 min | Fetch due sources, create/cluster stories, discoveries, opportunity candidates |
| `notifications` | 15 min | Followed-entity, breaking and status-change notifications |
| `enrich` | 30 min | AI synthesis for top stories (skipped without `ANTHROPIC_API_KEY`) |
| `sports_sync` | 30 min | Fixtures/standings (skipped without provider keys) |
| `opportunity_status` | 60 min | Record status transitions (computed status vs last recorded) |
| `daily_brief` | 120 min | Build today's brief once per edition |
| `email_digest` | 60 min | Daily digest at 01–02 UTC (skipped without `RESEND_API_KEY`) |
| `deadline_reminders` | 6 h | Reminders N days before tracked deadlines |
| `opportunity_monitor` | 12 h | Fetch official pages, diff hashes, flag changes for review |
| `maintenance` | 24 h | Retention clean-up (see DATABASE.md) |

Triggers: GitHub Actions every 15 minutes (`.github/workflows/jobs.yml`), plus Vercel Cron daily as a fallback
(Vercel Hobby only allows daily crons). The CLI `npm run jobs:run -- tick` runs jobs locally.

## 5. Trust & safety design

- **Untrusted input.** Feed and page content is reduced to plain text (`lib/text.stripHtml`) and rendered only as React text nodes. Nothing from a source is rendered as HTML.
- **Prompt injection.** Sources go to the model as quoted data inside `<source>` elements. Forged tags are neutralised, and the system prompt forbids following embedded instructions. Citations are validated against the retrieved set before display.
- **No fabrication.** Missing sports, AI or email providers produce explicit "not configured" states. Opportunity status is computed from deadlines on every read, so an expired programme can never show as open.
- **Isolation.** RocNews has its own repository, database, auth, environment variables and deployment. Nothing connects to other Rocduert systems.
