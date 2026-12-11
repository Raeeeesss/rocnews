# RocNews — Roadmap

## Phase 0: Built (this delivery)
Working application: ingestion from 69 verified sources, clustering, scoring, verification labels, 53 page routes, accounts
(local auth; Supabase auth wired), personalisation and presets, bookmarks, collections, application tracker, follows, notifications,
daily brief, Ask RocNews (retrieval with an optional AI layer), opportunity lifecycle with computed status, admin panel with audit log,
jobs, security controls, and tests (unit, integration, E2E). See `docs/quality/TESTING.md` for what was verified.

## Phase 1: Launch readiness (owner actions + 2–4 weeks)
- Create the dedicated GitHub repo, Supabase project and Vercel project; deploy to a new domain (`docs/operations/DEPLOYMENT.md`).
- **Legal:** counsel review of Privacy and Terms (DPDP Act 2023; GDPR if serving the EU); review each publisher's feed terms before any commercial use.
- Add `ANTHROPIC_API_KEY`; build a small evaluation set for story synthesis and Ask (faithfulness, citation accuracy, injection resistance) and tune prompts and effort.
- Add `FOOTBALL_DATA_API_KEY` (and test the CricketData adapter with a key).
- Custom SMTP for Supabase Auth; Resend for digests; verify the email-digest job.
- Monitoring: uptime check on `/api/health`, error tracking (e.g. Sentry), Dependabot.
- Editorial operations: owner/editor accounts, a weekly opportunity verification routine (the status engine closes expired programmes automatically, but details such as amounts and eligibility need a human).
- Genuine Rocduert brand assets, if the product should carry the Rocduert logo (none were supplied; none are approximated).

## Phase 2: First 3 months
- CDN caching for anonymous pages; precomputed `hot_score` (see COSTS-AND-SCALING.md).
- Web push notifications; weekly digest; saved searches and alerts.
- Nonce-based CSP.
- Batch API for enrichment; Ask answer caching and free-tier quota.
- More Kerala and Indian sources, including Malayalam-language feeds (needs language-aware classification).
- Opportunity page-change review UX (side-by-side diff), partner submission form with verification.
- OpenAlex for research (Indian institutions, funding calls).

## Phase 3: 3–9 months
- Multilingual UI (Malayalam, Hindi).
- Semantic / hybrid search (pgvector) and embedding-based clustering.
- Installable PWA, then native apps if engagement warrants.
- Founder/team workspaces (shared trackers), calendar (ICS) export of deadlines.
- Monetisation launch (see MONETISATION.md).

## Phase 4: Later
- Licensed news API for breadth; licensed live sports data.
- Partner data API for verified opportunities.
- Regional editions beyond India.
