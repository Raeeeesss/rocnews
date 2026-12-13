# RocNews — Deployment (Supabase + Vercel + GitHub)

RocNews must run on **its own** GitHub repository, Supabase project, Vercel project, domain and secrets.
Do not reuse any existing Rocduert database, project, deployment, DNS record or secret.

Nothing has been created or deployed yet. Each step below needs the owner's own accounts.

## 1. GitHub repository

```bash
git init -b main            # already done locally if you received this folder initialised
git add -A && git commit -m "Initial RocNews import"
gh repo create rocduert/rocnews --private --source . --push    # or create it in the GitHub UI and push
```

Repository settings:
- **Secrets → Actions:** `CRON_SECRET` (same value as in Vercel).
- **Variables → Actions:** `ROCNEWS_URL` = the production URL, no trailing slash.
- Branch protection on `main`: require the **CI** workflow (lint, unit + integration tests against Postgres 17, build).

## 2. Supabase project (new, dedicated)

1. Create a new project (region close to your readers, e.g. Mumbai `ap-south-1` for India). Save the database password in a password manager.
2. Dashboard **Connect** button → connection strings (replace `[YOUR-PASSWORD]`, **including the square brackets**, with the password):
   - **Session pooler** (port 5432) → `DATABASE_URL_DIRECT`, used for migrations, seed and `admin:grant`. Prefer it over the direct `db.<ref>.supabase.co` host, which is IPv6-only unless you buy the IPv4 add-on.
   - **Transaction pooler** (port 6543) → `DATABASE_URL`, with `DATABASE_POOLER=true`. This flag is required: besides turning off prepared statements, it turns off postgres.js query pipelining, which Supavisor does not support (pipelined queries never return and every page hangs until the 300 s function timeout).
3. Run migrations and the seed from your machine:
   ```bash
   npm run db:migrate        # uses DATABASE_URL_DIRECT; Supabase already has auth.*, so the local shim is skipped
   npm run db:seed
   npm run jobs:run -- ingest --force
   ```
4. **Authentication → Providers → Email:** enabled, **Confirm email: ON** (required. `ADMIN_EMAILS` promotes verified emails only).
5. **Authentication → URL configuration:** Site URL = production URL; add `https://<your-domain>/**` (and `http://localhost:3000/**` for local testing) to the redirect allow-list.
6. **Authentication → Email templates:** keep the defaults (they link to the redirect URL above), or use `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email`.
   **Reset password** template: subject `Your RocNews password reset code`, body from [email-templates/reset-password.html](email-templates/reset-password.html) (change the domain if yours differs). It carries a code the reader types on `/forgot-password` and a link to `/reset-password`, which uses nothing up until the reader saves a new password, so mail scanners that open links cannot spend it and a slow email still works.
7. Configure custom SMTP before launch. Supabase's built-in mailer is rate-limited and by default only delivers to your project team's addresses, so other people signing up get no confirmation email.
8. Keep the **secret (service-role) key unused**: RocNews connects with the database URL and enforces RLS itself through `withUser()`.
9. **Data API (recommended):** RocNews never calls PostgREST. In **Settings → Data API**, disable the Data API (or remove `public` from the exposed schemas). RLS already protects every table; this also stops anyone posting correction reports directly to the REST endpoint, which would bypass the app's rate limits.

## 3. Vercel project (new)

1. Import the GitHub repository as a **new** project (framework preset: Next.js). Do not attach it to an existing project or domain. `vercel.json` pins `"framework": "nextjs"`, because a project created with `vercel project add` has no preset and the deploy fails looking for a `public` output folder.
   `vercel.json` also pins functions to `bom1` (Mumbai), next to a Supabase project in `ap-south-1`. If your database is elsewhere, change `regions` to the nearest Vercel region: every page makes several queries, so a cross-continent hop adds seconds.
2. Environment variables (Production; set Preview separately with a **separate** Supabase project or branch):

| Variable | Value |
|---|---|
| `NEXT_PUBLIC_SITE_URL` | `https://<your-domain>` |
| `DATABASE_URL` | Supabase transaction pooler URL |
| `DATABASE_POOLER` | `true` |
| `AUTH_PROVIDER` | `supabase` |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase → Project settings → API Keys (the legacy anon key also works as `NEXT_PUBLIC_SUPABASE_ANON_KEY`) |
| `SESSION_SECRET` | New random 32+ bytes (rate-limit key hashing) |
| `ADMIN_EMAILS` | Your verified admin address(es) |
| `CRON_SECRET` | New random 32+ chars (also in GitHub secrets) |
| `BRIEF_TIMEZONE` | `Asia/Kolkata` (or your edition's zone) |
| Subscriptions | `DODO_PAYMENTS_API_KEY`, `DODO_PAYMENTS_WEBHOOK_KEY`, `DODO_PAYMENTS_ENVIRONMENT`, `DODO_PRODUCT_MONTHLY`, `DODO_PRODUCT_YEARLY` (optional), `PAYWALL_ENABLED` (keep `false` until a test purchase works). See [BILLING-AND-ALERTS.md](BILLING-AND-ALERTS.md) |
| Push alerts | `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` |
| One device rule | `DEVICE_LIMIT` (empty = on; `off` only for testing). Needs `SESSION_SECRET` |
| Optional | `GEMINI_API_KEY`, `GEMINI_MODEL` (or `AI_PROVIDER=anthropic` with `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL`), `AI_ENRICH_LIMIT`, `GITHUB_TOKEN`, `RESEND_API_KEY`, `EMAIL_FROM` |

3. **Function duration:** `/api/cron/[job]` requests `maxDuration = 300`. Confirm your plan allows it. If the plan caps lower, the job budget (`budgetMs` in the route) should be reduced to fit.
4. **Cron:** `vercel.json` schedules `/api/cron/tick` daily (03:00 UTC), the Hobby limit. Vercel sends `Authorization: Bearer $CRON_SECRET` automatically. The 15-minute cadence comes from `.github/workflows/jobs.yml`. For alerts within minutes, schedule the tick every 5 minutes from Supabase pg_cron ([BILLING-AND-ALERTS.md §5](BILLING-AND-ALERTS.md#5-getting-stories-in-near-real-time)). Charging money requires Vercel **Pro** (Hobby is for non-commercial use).
5. Deploy. **No domain yet?** Use the free `https://<project>.vercel.app` URL: set `NEXT_PUBLIC_SITE_URL` to it, and add it to Supabase's Site URL and redirect list. When you buy a domain, add it under **Settings → Domains**, update those three places, and redeploy. Use a new hostname; do not modify existing production DNS records.

## 4. After the first deploy

```bash
curl -s https://<domain>/api/health                       # {"ok":true,...}
curl -s -H "Authorization: Bearer $CRON_SECRET" https://<domain>/api/cron/ingest
curl -s -H "Authorization: Bearer $CRON_SECRET" https://<domain>/api/cron/tick
```

Then sign up with an address in `ADMIN_EMAILS`, confirm it from the email, sign in, and open `/admin`.
Check Admin → Sources (health), Jobs (recent runs) and Editorial (tier-4 drafts).

Smoke checklist: home shows today's stories; a story page links its sources; `/opportunities` shows no expired
programme as open; `/pricing` shows the plan (or "Subscriptions open soon" without Dodo keys); `/ask` answers with citations
(or cited search results without an AI key); `robots.txt` and `sitemap.xml` load.

## 5. Rollback

Vercel → Deployments → promote the previous deployment. Migrations are forward-only; write a new migration to reverse a schema change.
Supabase Pro includes daily backups; enable point-in-time recovery before you depend on user data.
