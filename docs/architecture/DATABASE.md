# RocNews — Database Design

Postgres 17 (Supabase in production; embedded Postgres locally). Schema lives in `db/migrations/` and is applied in order
by `npm run db:migrate`, which records checksums in `schema_migrations`. On plain Postgres (local, CI),
`db/bootstrap/standalone.sql` first creates the Supabase-compatible `auth` schema, `auth.uid()`, and the `anon`, `authenticated` and `service_role` roles,
so the same migrations run everywhere.

## 1. Tables

| Area | Tables | Notes |
|---|---|---|
| Identity | `profiles`, `user_preferences` | `profiles.id` = `auth.users.id`; created by the `on_auth_user_created` trigger. `role ∈ {reader, editor, admin}` |
| Sources | `sources`, `source_health_checks` | Tier 1–4, region + `region_scope` (section/mixed), ETag/Last-Modified, failure backoff |
| News | `raw_items`, `stories`, `story_sources`, `story_entities`, `story_versions`, `categories`, `entities` | `raw_items.url_hash` (canonical URL) is **globally unique**, which makes re-ingestion idempotent. Stories are clusters of raw items |
| Opportunities | `opportunities`, `opportunity_deadlines`, `opportunity_status_history`, `opportunity_versions`, `opportunity_page_snapshots`, `opportunity_candidates` | Multiple deadlines per programme; status computed by `opportunity_effective_status()` and exposed through `opportunity_view` |
| Discovery | `discoveries` | Repos, models, papers, products with maturity, licence and metrics |
| Subscriptions | `subscriptions`, `billing_events` | One row per Dodo subscription; `subscription_grants_access()` decides access. `billing_events` stores each webhook once (by webhook id) so retries are harmless |
| Devices & push | `user_devices`, `push_subscriptions`, `push_state` | One active device per user; push endpoints per device; `push_state` keeps each reader's alert cursor and last push time |
| Ingestion state | `sitemap_seen`, `generic_images` | URLs already read from sitemap sources; picture addresses found on 3+ stories (a publisher's generic share banner), never used again |
| Story pictures | `stories.image_url`, `image_credit`, `image_kind` (`feed`/`page`/`editor`), `image_tier`, `image_checked_at`; `raw_items.image_url` | Added in `0006_story_images.sql`. The feed's picture is stored at ingest; the `images` job looks up the article page's og:image for stories without one; an editor's picture always wins |
| Engagement | `bookmarks`, `collections`, `collection_items`, `opportunity_tracking`, `follows`, `notifications` | All owner-scoped under RLS |
| Briefs | `daily_briefs` | One row per date + edition |
| Editorial & trust | `editorial_reviews`, `corrections_reports`, `audit_logs` | Every staff action is audit-logged |
| Operations | `job_runs`, `job_locks`, `rate_limits`, `schema_migrations` | |

## 2. Row Level Security model (`0003_rls.sql`)

- RLS is **enabled on every table**. Grants start from `revoke all` (least privilege).
- **Public content** (`stories`, `opportunities`, `discoveries`, briefs): `select` for `anon`/`authenticated` only where published (`status = 'published'` / `editorial_status = 'published'`), or for staff via `is_staff()`.
- **Sources**: column-level grant hides internals (`etag`, `last_error`, …).
- **Owner data**: `user_id = auth.uid()` for select/insert/update/delete. Collection items are checked through their parent collection.
- **Profiles**: users can update only descriptive columns. `role` has no update grant, so self-promotion fails with *permission denied*.
- **Notifications**: users read, mark read and delete their own. Only the server creates them.
- **Corrections**: anyone may insert (`status` must be `new`, `user_id` must be null or self). Nobody but the server reads them.
- **Subscriptions and devices**: readers may read their own `subscriptions` and `user_devices` rows; only the server writes them (from verified webhooks and sign-in).
- **Internal tables** (`raw_items`, `job_*`, `audit_logs`, `rate_limits`, `billing_events`, `push_state`, …): RLS on, no policies, no grants.
- The server uses a privileged connection for public reads (always filtered in SQL), jobs and staff actions, and `withUser()` for everything user-owned.

## 3. Functions

| Function | Purpose |
|---|---|
| `opportunity_effective_status(manual, opens, next_deadline, last_deadline, rolling, now)` | Status at read time. Mirrors `lib/opportunities/status.js`; parity is tested |
| `is_staff()`, `current_user_role()` | `security definer` lookups used by policies |
| `hit_rate_limit(key, window_seconds, max)` | Atomic fixed-window counter; `execute` revoked from `anon`/`authenticated` |
| `set_updated_at()` | `updated_at` triggers |

## 4. Indexing

List queries are backed by indexes. Most story indexes are **partial** (`where status = 'published'`), so drafts don't bloat them:
`(first_published_at desc)`, `(category, last_source_at desc)` and `(importance desc)`. `regions` and the full-text
`search_tsv` use GIN, and `title_norm` has a trigram index for fuzzy search and clustering.
`stories_enrich_idx` serves the enrichment queue. Opportunities are indexed by `(editorial_status, updated_at)` and
full text; deadlines by `(opportunity_id, due_at)` and `due_at`. User tables are indexed by `(user_id, created_at desc)`,
with a partial index for unread notifications. `sources_due_idx` covers `next_fetch_at where is_active`.

Hot ranking uses `importance × 0.5^(age / 18 h)` computed at query time, so stored `importance` never needs rewriting.
At large scale this expression is not index-assisted; see `docs/product/COSTS-AND-SCALING.md` for the plan (a
precomputed `hot_score` refreshed by the ingest job).

## 5. Retention (`maintenance` job)

| Data | Kept |
|---|---|
| `source_health_checks` | 7 days |
| `job_runs` | 60 days (every-minute jobs `ingest`, `notifications`, `push`, and skipped runs: 7 days) |
| `rate_limits` | 2 days |
| Read notifications | 180 days |
| Unattached `raw_items` | 30 days |
| `opportunity_page_snapshots` | Latest 5 per opportunity |
| Discoveries | 90 days |
| Stale `job_locks` | Released |
| `billing_events` | Personal details removed after 90 days; rows deleted after 1 year (Dodo keeps the invoices) |
| Revoked `user_devices` | 45 days |
| `push_subscriptions` | Removed when the push service says the endpoint is gone (404/410) or after 5 failed sends |

Stories, opportunities, versions, status history and audit logs are kept. They form the public record and the corrections trail.

## 6. Migrations workflow

1. Add `db/migrations/NNNN_description.sql` (never edit an applied migration; the checksum check will refuse).
2. `npm run db:migrate` locally, then `node scripts/migrate.mjs --url "$DATABASE_URL_TEST"` for the test database.
3. In production, run migrations with the **direct** connection (`DATABASE_URL_DIRECT`, port 5432), not the pooler.
