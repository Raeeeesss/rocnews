# RocNews — Local Development

Requirements: Node.js 20.9+ (developed on 24), npm, git. No Docker needed.

```bash
npm install
cp .env.example .env.local        # then set SESSION_SECRET (see the comment in the file)
npm run db:local                  # terminal 1: embedded Postgres 17 on 127.0.0.1:54329 (data in ./.localdb)
npm run db:migrate                # creates the schema (+ Supabase-compatible auth shim on plain Postgres)
node scripts/migrate.mjs --url postgres://postgres:postgres@127.0.0.1:54329/rocnews_test
npm run db:seed                   # categories, sources, entities, verified opportunities
npm run jobs:run -- ingest --force   # first ingest: fetches the live feeds (~20 s)
npm run jobs:run -- tick          # everything else that is due (brief, statuses, …)
npm run dev                       # http://localhost:3000
```

Make yourself an admin (local sign-ups are unverified, so `ADMIN_EMAILS` does not apply locally):

```bash
# sign up in the browser first, then:
npm run admin:grant -- --email you@example.com
```

## Useful commands

| Command | Purpose |
|---|---|
| `npm run jobs:run -- --help` | Job CLI: `tick`, a single job, `--slugs=a,b`, `--force`, `--limit` |
| `npm run jobs:run -- ingest --slugs=bbc-world --force` | Ingest one source now |
| `node scripts/reset-content.mjs --yes` | Local only: truncate content tables and reset source fetch state |
| `node scripts/gen-source-directory.mjs` | Regenerate `docs/research/02-source-directory.md` from the registry |
| `npm run lint` | ESLint (flat config, `eslint-config-next`) |
| `npm test` | Unit + integration tests (integration needs `DATABASE_URL_TEST`, a database whose name ends in `_test`) |
| `npm run build && npx playwright test` | End-to-end tests (Playwright starts `next start` on :3100 against your local DB) |

First-time Playwright: `npx playwright install chromium`.

## Optional providers

Each is off until its key is set. On a server that stays running, `RUN_SCHEDULER=true` makes news arrive on its own (see `.env.example`); the UI shows an honest "not configured" state instead of placeholder data.

| Variable | Enables |
|---|---|
| `GEMINI_API_KEY` (or `ANTHROPIC_API_KEY`) | Full stories in RocNews's own words on story pages and AI answers in Ask RocNews, by Google Gemini (`GEMINI_MODEL`, empty = free models in order: `gemini-4-hydrogen`, `gemini-3.8-flash`, `gemini-3.7-flash`, `gemini-3.6-flash`, `gemini-3.5-flash`; a reader waiting on a story page gets the fast `gemini-3.5-flash-lite`, `gemini-3.1-flash-lite`, `gemini-flash-lite-latest` first) or Claude (`AI_PROVIDER=anthropic`). Fallback: the publishers' short summaries, cited search results |
| `DODO_PAYMENTS_*`, `DODO_PRODUCT_*`, `PAYWALL_ENABLED` | Subscriptions and the paywall (see [BILLING-AND-ALERTS.md](BILLING-AND-ALERTS.md)) |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | Push alerts to phones and computers |
| `GITHUB_TOKEN` | Higher GitHub Search rate limits for discoveries |
| `RESEND_API_KEY` + `EMAIL_FROM` | Daily email digest (untested without a key) |
