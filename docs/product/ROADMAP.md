# RocNews — Roadmap

## Phase 0: Built
Working application: ingestion from 69 verified sources, clustering, scoring, verification labels, 53 page routes, accounts
(local auth; Supabase auth wired), personalisation and presets, bookmarks, collections, application tracker, follows, notifications,
daily brief, Ask RocNews (retrieval with an optional AI layer), opportunity lifecycle with computed status, admin panel with audit log,
jobs, security controls, and tests (unit, integration, E2E). See `docs/quality/TESTING.md` for what was verified.

**IT-only relaunch (2026-12-11, local, not yet deployed):** tech-only taxonomy (9 categories: AI, developers, apps & platforms, devices, security, startups,
launches & tools, research, tech industry; plus an India section), 77 tech sources including sitemap ingestion, "act now" stories, a $1/month subscription through
Dodo Payments (paywall switch, webhooks, billing page, refunds policy), one active device per account with 5 switches a month,
installable web app with push alerts (four alert levels, keyword alerts), and a new design with hand-drawn icons.

## Phase 1: Launch readiness (owner actions + 2–4 weeks)
- Create the dedicated GitHub repo, Supabase project and Vercel project; deploy to a new domain (`docs/operations/DEPLOYMENT.md`).
- **Legal:** counsel review of Privacy and Terms (DPDP Act 2023; GDPR if serving the EU); review each publisher's feed terms before any commercial use.
- Add `GEMINI_API_KEY` (turn on Gemini billing before charging readers); build a small evaluation set for story synthesis and Ask (faithfulness, citation accuracy, injection resistance) and tune prompts and effort.
- Create a Dodo Payments account; run one test-mode purchase end to end; then switch on the paywall (`docs/operations/BILLING-AND-ALERTS.md`).
- Move to Vercel Pro (Hobby is for non-commercial use) or schedule `/api/cron/tick` with Supabase pg_cron before charging.
- Test push alerts on Android, desktop and an installed iPhone app.
- Custom SMTP for Supabase Auth; Resend for digests; verify the email-digest job.
- Monitoring: uptime check on `/api/health`, error tracking (e.g. Sentry), Dependabot.
- Editorial operations: owner/editor accounts, a weekly opportunity verification routine (the status engine closes expired programmes automatically, but details such as amounts and eligibility need a human).
- Genuine Rocduert brand assets, if the product should carry the Rocduert logo (none were supplied; none are approximated).

## Phase 2: First 3 months
- CDN caching for anonymous pages; precomputed `hot_score` (see COSTS-AND-SCALING.md).
- Weekly digest; saved searches; admin button to reset a reader's devices.
- Nonce-based CSP.
- Batch API for enrichment; Ask answer caching and free-tier quota.
- More Indian tech sources, including Malayalam-language feeds (needs language-aware classification).
- Opportunity page-change review UX (side-by-side diff), partner submission form with verification.
- OpenAlex for research (Indian institutions, funding calls).

## Phase 3: 3–9 months
- Multilingual UI (Malayalam, Hindi).
- Semantic / hybrid search (pgvector) and embedding-based clustering.
- Native apps if engagement warrants (the installable web app ships in the relaunch).
- Founder/team workspaces (shared trackers), calendar (ICS) export of deadlines.
- Yearly plan and team plans (see MONETISATION.md).

## Phase 4: Later
- Licensed news API for breadth.
- Partner data API for verified opportunities.
- Regional editions beyond India.
