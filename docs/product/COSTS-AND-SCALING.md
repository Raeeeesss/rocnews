# RocNews — Cost & Scaling Estimates

_Prepared 2026-12-11. These are planning estimates, not quotes. Vendor prices are as reported in late 2026; check each vendor's pricing page before committing. "MAU" = monthly active users._

## 1. What we measured locally

- One full ingest of 69 active sources: **1,446 items → 1,308 stories + 169 discoveries in about 17 s**. This was a first-run backfill (feeds expose up to about 72 h of items), so steady-state volume is likely **800–1,500 new items/day**.
- Database after the backfill: **20 MB**. At roughly 1,500 items/day with indexes, expect **about 1–2 GB/year**, comfortably inside a Supabase Pro disk allowance for years.
- Every page is server-rendered per request (no caching yet). That is simple and always fresh, but it is the main cost driver at scale (see §4).

## 2. Unit prices used

| Item | Price used | Note |
|---|---|---|
| Vercel Pro | $20/member/month + usage | **Hobby is for non-commercial use**: a monetised RocNews needs Pro |
| Supabase Pro | $25/month incl. small compute, 8 GB disk, 100k MAU auth | Larger compute add-ons about $15–$410/month |
| Resend | Free 3,000 emails/month; Pro about $20/month for 50k | Email is optional |
| Google Gemini 4 Hydrogen (`gemini-4-hydrogen`, the AI in use) | Free tier: $0 with daily limits (Google may use the content to improve its products). Paid: $1.50 / MTok input, $7.50 / MTok output | Model configurable via `GEMINI_MODEL`; prices from aistudio.google.com/docs/pricing, Dec 2026 |
| Claude Opus 5.5 (`claude-opus-5-5`, alternative) | $4 / MTok input, $20 / MTok output, $0.20 / MTok cache reads | `AI_PROVIDER=anthropic`; model via `ANTHROPIC_MODEL` |
| Dodo Payments | 4% + $0.40 per payment, +0.5% subscriptions, +1.5% non-US cards; $1 per refund | Merchant of record; see MONETISATION.md |
| Web push (VAPID) | Free (browser push services) | No vendor account needed |
| Domain | about $10–20/year | |

## 3. AI cost model (the variable that matters most)

Prices are Gemini 4 Hydrogen on the paid tier ($1.50 / MTok in, $7.50 / MTok out, thinking billed as output). On the free tier the cost is $0 but Google allows only 20 requests a day for this model (seen 2026-12-12); after that, explainers wait for the next day and stories keep the publishers' summaries.

| Feature | Tokens per call (estimate) | Cost per call (paid tier) | Volume control |
|---|---|---|---|
| Story explainer | about 10k in (feed summaries plus up to 3 article texts) + about 5k out incl. thinking | **about $0.05** | `AI_ENRICH_LIMIT` per 5-minute run (default 12); in practice limited by new stories, about 300–400 a day → **about $15–20/day** if every story gets one |
| Ask RocNews | about 5k in (12 retrieved sources) + about 3k out incl. thinking | **about $0.03** | Rate limits: 8/h anonymous, 30/h signed in |
| Daily brief | No AI call today (deterministic) | $0 | — |

These are estimates from typical prompt sizes, not measured bills: check real usage in Google AI Studio after the first day with a key. Levers: lower `AI_ENRICH_LIMIT`, explain only stories above an importance threshold, a cheaper Gemini Flash model via `GEMINI_MODEL`, or caching answers to repeated Ask questions. Changing the model is the owner's call: measure quality on real stories first.

## 4. Scenarios (monthly, USD, order of magnitude)

| | Launch (≤ 1k MAU) | 10k MAU | 100k MAU | 1M MAU |
|---|---|---|---|---|
| Page views (assume about 20/user) | ≤ 20k | 200k | 2M | 20M |
| Hosting (Vercel) | $20 | $20–50 | $100–300 | $1,000–3,000 without caching; far less with CDN caching of anonymous pages |
| Database (Supabase) | $25 | $40–85 | $135–300 (larger compute + read replica) | $500–1,500 (XL compute, replicas) |
| Email | $0 | $20 | $20–100 | $500–3,000 (daily digests to a large opted-in base; consider SES) |
| AI enrichment (`AI_ENRICH_LIMIT=5`) | about $220 | about $220 | about $220–450 | about $450 (volume is per story, not per user) |
| AI Ask (5% of MAU ask 2/day at $0.05) | about $50–150 | about $1,500 | about $15,000 | about $150,000 if ungated |
| **Total excluding Ask** | **about $270** | **about $300–380** | **about $500–1,200** | **about $2,500–8,000** |

**Reading the table:** infrastructure stays modest because content volume is fixed by sources, not users. **Ask RocNews is the
cost that scales with users.** Beyond about 10k MAU it needs a free-tier daily quota, answer caching and, most likely, a paid plan (see MONETISATION.md).

## 5. Scaling plan (in order)

1. **Cache anonymous pages** (Next.js `use cache` / ISR with tag revalidation after each ingest). Most traffic is anonymous and the content changes every 15 minutes, so this removes most function invocations and DB reads.
2. **Precompute `hot_score`** in the ingest job and index it, instead of computing recency decay per query.
3. **Read replica** for public reads; keep writes and jobs on the primary.
4. **Separate ingestion worker** (a long-running process or queue) once jobs approach function time limits.
5. **Search:** Postgres FTS is fine to about 1M stories; consider Meilisearch/Typesense or pgvector hybrid search after that.
6. **Email** via SES for very large digests; web push for real-time alerts.
