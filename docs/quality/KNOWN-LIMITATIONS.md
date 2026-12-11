# RocNews — Known Limitations

| Area | Limitation | Impact | Planned |
|---|---|---|---|
| Rendering | Every page is server-rendered per request (no CDN caching yet) | Fine at launch; the main hosting cost at scale | Cache anonymous pages with tag revalidation after ingest |
| Ranking | Hot score (importance × recency decay) is computed per query | Not index-assisted at very large volumes | Precompute `hot_score` in the ingest job |
| Clustering | Lexical headline similarity (no embeddings); occasionally over-merges an ongoing event (e.g. daily chess rounds) or splits differently-worded coverage | Some duplicates or merges; editors can merge stories in Admin | Embedding-assisted clustering |
| Classification | Rule-based, English only; mixed Indian feeds rely on place-name matching | Occasional mis-categorisation; no Malayalam/Hindi sources yet | Language-aware classification, AI refinement |
| Sources | 69 active feeds; 8 inactive: 2 need API keys (sports), 2 returned empty feeds, 1 blocked automated requests (403), 1 returned HTML instead of RSS, 1 feed URL 404, 1 robots.txt default-deny (The Register) | Coverage gaps in some regions/topics | Add sources; licensed API for breadth |
| Opportunities | 17 seeded (11 published), verified on 2026-12-10. The page monitor flags changes but does not auto-edit facts | Needs a regular human verification routine | Review UX, partner submissions |
| Sports | No fixtures, results or standings without provider keys; CricketData adapter untested | Sports Centre shows news only (by design: no simulated data) | Add keys; licensed live data later |
| AI | Untested without a key; enrichment quality not evaluated | Stories show extractive summaries; Ask shows cited search results | Key + evaluation set |
| Email | Digest untested; local auth has no email flows (no verification, no password reset). On Supabase, the built-in mailer is rate-limited and by default delivers only to the project team's addresses, so members of the public get no confirmation email until custom SMTP is configured | Public sign-up is not usable until SMTP is set up | Custom SMTP (e.g. Resend) in Supabase → Authentication → SMTP |
| Auth (local) | Local sign-ups are unverified by design | `ADMIN_EMAILS` does not apply locally; use `npm run admin:grant` | — |
| Scheduling | Vercel Hobby allows only daily crons; 15-minute cadence relies on GitHub Actions, which is best-effort and can be delayed. Until the repository variable `ROCNEWS_URL` and secret `CRON_SECRET` are set, only the daily Vercel cron runs | Ingest may lag a few minutes (or a day without the GitHub settings) | Vercel Pro cron |
| Rate limiting | Fails open if the database errors | Availability over strictness | Optional edge rate limiting |
| CSP | Scripts allow `'unsafe-inline'` (Next.js bootstrap) | Weaker XSS defence in depth | Nonce-based CSP |
| Search | Postgres full text (English config) + trigram; no semantic search | Weaker recall for paraphrased queries | Hybrid/pgvector search |
| Notifications | In-app only (email digest optional); no web push | — | Web push |
| i18n | English UI only | — | Malayalam, Hindi |
| Legal | Privacy and Terms are drafts; several publisher feeds permit non-commercial use only | **Must be reviewed before public launch or monetisation** | Counsel review |
| Brand | Original typographic wordmark; no Rocduert logo was supplied, so none is shown (only the text "A Rocduert product.") | — | Add genuine brand assets when provided |
