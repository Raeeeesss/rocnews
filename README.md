# RocNews

**Know What Matters. Before You Miss It.** A Rocduert product.

Live at **https://www.rocnews.org** (rocnews.org redirects there).

RocNews is a paid ($1 a month) tech-news service for founders, developers, students and everyone else who wants the
important things without the noise: AI, developers, apps and platforms, devices, security, startups, launches, research,
the tech industry and India, plus open startup programmes and free credits with live deadline tracking.
Every story shows its sources, a verification label and why it ranks where it does. Popularity alone never ranks anything.

## Status

| | |
|---|---|
| Application | Built and running locally: 53 pages, admin panel, jobs, accounts, personalisation, Ask RocNews |
| Tests | Lint clean · 56 unit · 15 integration (real Postgres, RLS enforced) · 19 end-to-end, all passing ([report](docs/quality/TESTING.md)) |
| Live data | 69 verified publisher feeds and APIs ingest without errors |
| Not yet connected | GitHub repository, Supabase project, Vercel deployment, domain; optional keys for AI, sports and email. See [Deployment](docs/operations/DEPLOYMENT.md) |

## Quick start (local)

```bash
npm install
cp .env.example .env.local      # set SESSION_SECRET; RUN_SCHEDULER=true to fetch news on its own
npm run db:local                # separate terminal: embedded Postgres 17, no Docker
npm run db:migrate && npm run db:seed
npm run jobs:run -- ingest --force
npm run dev                     # http://localhost:3000
```

Without `RUN_SCHEDULER=true` (or an outside timer calling `/api/cron/tick`), news only arrives when you run `npm run jobs:run -- tick`.

Full instructions: [docs/operations/SETUP.md](docs/operations/SETUP.md).

## Stack

Next.js 16 (App Router, JavaScript) · React 19 · Tailwind CSS 4 · Postgres 17 / Supabase (Auth, RLS) · postgres.js ·
zod · Google Gemini (optional, `gemini-4-hydrogen` then free Flash models; Claude selectable) · Vitest · Playwright · Vercel.

## Scripts

| Script | Purpose |
|---|---|
| `npm run dev` / `build` / `start` | Next.js |
| `npm run lint` | ESLint |
| `npm test` | Unit + integration tests |
| `npm run test:e2e` | Playwright end-to-end tests |
| `npm run db:local` / `db:migrate` / `db:seed` | Local database, migrations, seed data |
| `npm run jobs:run -- <job\|tick>` | Run background jobs |
| `npm run admin:grant -- --email <address>` | Grant a staff role (audit-logged) |

## Project layout

```
app/            Pages, server actions (app/actions), route handlers (app/api), admin (app/admin)
components/     UI (site chrome, news, opportunities, sports, ask, admin, forms)
lib/            Domain modules: ingestion, opportunities, ai, ask, brief, sports, jobs, auth, db, data, security
db/             Migrations, local auth shim, seed data (sources, taxonomy, verified opportunities)
scripts/        CLI: local DB, migrate, seed, jobs, grant role, source-directory generator
tests/          unit, integration (Postgres), e2e (Playwright)
docs/           Research, product, architecture, operations, quality
.github/        CI and the 15-minute scheduler workflow
```

## Documentation

- **Research:** [Competitor analysis](docs/research/01-competitor-analysis.md) · [Source directory](docs/research/02-source-directory.md) · [Data provider & API comparison](docs/research/03-api-provider-comparison.md)
- **Product:** [PRD](docs/product/PRD.md) · [Roadmap](docs/product/ROADMAP.md) · [Costs & scaling](docs/product/COSTS-AND-SCALING.md) · [Monetisation proposal](docs/product/MONETISATION.md)
- **Architecture:** [Architecture](docs/architecture/ARCHITECTURE.md) · [Database design](docs/architecture/DATABASE.md)
- **Operations:** [Setup](docs/operations/SETUP.md) · [Deployment](docs/operations/DEPLOYMENT.md) · [Security & legal checklist](docs/operations/SECURITY.md) · [API](docs/operations/API.md)
- **Quality:** [Testing report](docs/quality/TESTING.md) · [Known limitations](docs/quality/KNOWN-LIMITATIONS.md)

## Ground rules

RocNews never invents news, citations, URLs, scores, transfers or eligibility; never shows an expired programme as open;
never presents sample data as current; stores only headlines, links, dates and short excerpts; honours robots.txt; and treats
all retrieved content as untrusted. It is fully isolated from other Rocduert systems: its own repository, database, auth,
environment and deployment.
