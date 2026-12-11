# RocNews — Known Limitations

| Area | Limitation | Impact | Planned |
|---|---|---|---|
| Rendering | Every page is server-rendered per request (no CDN caching yet) | Fine at launch; the main hosting cost at scale | Cache anonymous pages with tag revalidation after ingest |
| Ranking | Hot score (importance × recency decay) is computed per query | Not index-assisted at very large volumes | Precompute `hot_score` in the ingest job |
| Clustering | Lexical headline similarity (no embeddings); occasionally over-merges an ongoing event (e.g. a multi-day conference) or splits differently-worded coverage | Some duplicates or merges; editors can merge stories in Admin | Embedding-assisted clustering |
| Classification | Rule-based, English only; non-tech items are filtered out by keyword rules, and the India section relies on place-name matching | Occasional mis-categorisation (a non-tech story slipping in, or a tech story dropped) | Language-aware classification, AI refinement |
| Sources | 77 tech sources seeded; 75 active and all fetched without errors on 2026-12-11 (local run). 2 inactive: Google DeepMind's feed returned no parseable items; The Register's robots.txt is default-deny | Coverage gaps for some companies and regions | Add sources; licensed API for breadth |
| Opportunities | 17 seeded (11 published), verified on 2026-12-10. The page monitor flags changes but does not auto-edit facts | Needs a regular human verification routine | Review UX, partner submissions |
| AI | Untested without a key; enrichment quality not evaluated | Stories show extractive summaries; Ask shows cited search results | Key + evaluation set |
| Email | Digest untested; local auth has no email flows (no verification, no password reset). On Supabase, the built-in mailer is rate-limited and by default delivers only to the project team's addresses, so members of the public get no confirmation email until custom SMTP is configured | Public sign-up is not usable until SMTP is set up | Custom SMTP (e.g. Resend) in Supabase → Authentication → SMTP |
| Auth (local) | Local sign-ups are unverified by design | `ADMIN_EMAILS` does not apply locally; use `npm run admin:grant` | — |
| Scheduling | Vercel Hobby allows only daily crons; 15-minute cadence relies on GitHub Actions, which is best-effort and can be delayed. Until the repository variable `ROCNEWS_URL` and secret `CRON_SECRET` are set, only the daily Vercel cron runs | Ingest may lag a few minutes (or a day without the GitHub settings) | Vercel Pro cron |
| Rate limiting | Fails open if the database errors | Availability over strictness | Optional edge rate limiting |
| CSP | Scripts allow `'unsafe-inline'` (Next.js bootstrap) | Weaker XSS defence in depth | Nonce-based CSP |
| Search | Postgres full text (English config) + trigram; no semantic search | Weaker recall for paraphrased queries | Hybrid/pgvector search |
| Breaking label | Rule-based: 4+ publishers within 3 hours (3+ if one is a tier-1 primary source) | Can miss a real breaking story covered by few outlets, or label a busy-but-ordinary day | Tune with real traffic; editor override in Admin |
| Payments | Dodo Payments checkout, webhooks and the customer portal are built and unit/integration-tested with signed test events, but **no real Dodo checkout has run** (no account or keys yet) | Paywall must stay off (`PAYWALL_ENABLED` unset) until a test purchase succeeds | Owner creates a Dodo account; run one test-mode purchase end to end |
| Push alerts | Web push is built and tested with a mocked push service; not yet tried on real phones. iPhones only receive push after the site is added to the Home Screen (iOS 16.4+) | Alerts may need small fixes after the first real-device test | Test on Android Chrome, desktop Chrome/Edge and an installed iPhone app |
| One-device rule | Based on a signed browser cookie, not hardware. Clearing cookies or using a private window counts as a new device (uses one of the 5 monthly switches) | A reader who clears cookies often can hit the limit; for now an admin resets it in the database | Admin "reset devices" button |
| i18n | English UI only | — | Malayalam, Hindi |
| Legal | Privacy and Terms are drafts; several publisher feeds permit non-commercial use only | **Must be reviewed before public launch or monetisation** | Counsel review |
| Brand | Original typographic wordmark; no Rocduert logo was supplied, so none is shown (only the text "A Rocduert product.") | — | Add genuine brand assets when provided |
