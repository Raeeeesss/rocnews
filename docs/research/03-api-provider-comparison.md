# RocNews — Data Provider & API Comparison

_Prepared 2026-12-10. **Verified** = checked directly by us on that date (HTTP fetch or official page). **Reported** = from third-party comparison articles; confirm on the vendor's pricing and terms pages before any commercial commitment. Free tiers often do **not** permit commercial use._

## 1. Decision summary

| Need | Primary choice (launch) | Why | Secondary / upgrade path |
|---|---|---|---|
| General & regional news | **Publisher RSS/Atom feeds** (about 75 verified) | Keyless, no per-request cost, publisher-sanctioned syndication, original links preserved | A licensed news API for breadth once revenue exists (NewsData.io / NewsAPI paid tiers) |
| Tech discovery | **Hacker News API, GitHub Search API, Hugging Face Hub API, Product Hunt feed** | Official/public endpoints, keyless | GitHub token (higher limits); Product Hunt API needs a commercial agreement |
| Research | **arXiv API, Hugging Face Daily Papers, OpenAlex** | Open metadata, keyless | Semantic Scholar API key |
| Football data | **football-data.org** (key required) | Long-running, documented, attribution-based | API-Football / Sportmonks paid tiers for live data |
| Cricket data | **CricketData.org** (key required) | Developer-friendly cricket API | Licensed providers (e.g. Sportradar/Roanuz) for commercial live scores |
| AI synthesis | **Anthropic Claude API** (`claude-opus-5-5` default, configurable) | Structured outputs, strong instruction following, refusal fallback | Batch API for non-urgent enrichment (50% cost) |
| Email | **Resend** (key required) | Simple API, generous developer tier | Postmark / SES |
| Database & auth | **Supabase** (Postgres, Auth, RLS) | Managed Postgres with RLS and auth in one place | Neon + Auth.js; self-hosted Postgres |
| Hosting | **Vercel** | First-class Next.js support, crons, edge network | Cloudflare (Workers/Pages), Fly.io |

## 2. News APIs (reported, needs vendor confirmation)

| Provider | Free tier | Commercial use on free tier | Paid entry (reported) | Notes |
|---|---|---|---|---|
| NewsAPI.org | Developer plan; articles delayed about 24h | **No**: the pricing page labels the free plan development-only | About $449/mo | Strong coverage; costly |
| GNews | About 100 requests/day, 12h delay | **No** (non-commercial) | — | — |
| NewsData.io | About 200 credits/day, 48h delay | **Conflicting reports** | About $200–$1,300/mo | Must confirm terms |
| Publisher RSS | Unlimited (polite polling) | Syndication for linking/headlines is the intended use; **republishing full text is not** | $0 | RocNews choice for launch |

**Decision:** launch on direct publisher feeds. No news API is required, and no API key blocks launch. Re-evaluate when coverage gaps appear, such as specific regional languages.

## 3. Discovery & research APIs (verified reachable 2026-12-10)

| API | Auth | Limits / terms | Use in RocNews |
|---|---|---|---|
| Hacker News Firebase API (`hacker-news.firebaseio.com/v0`) | None | No published limit; poll politely | Top stories at 150 points or more become community-signal items |
| GitHub Search API | Optional token | 10 req/min without a token, 30 with one | New repos (last 7 days) sorted by stars, with licence (SPDX) |
| Hugging Face Hub API (`/api/models?sort=trendingScore`) | None (token optional) | Fair use | Trending models, with licence tags and pipeline type |
| Hugging Face Daily Papers (`/api/daily_papers`) | None | Fair use | Community-curated papers |
| arXiv API (`export.arxiv.org/api/query`) | None | **1 request per 3 seconds**; attribution requested | cs.AI, cs.CL, cs.LG, cs.CV and cs.RO latest submissions |
| OpenAlex (`api.openalex.org`) | None (polite pool via a generic contact parameter) | 100k req/day reported | Planned: institution/India research filters |
| Product Hunt public feed | None | The feed is public; the **API** needs a token and its terms restrict commercial use | Discovery only (title + link) |

## 4. Sports data

| Provider | Free tier (reported) | Live scores | Commercial | RocNews status |
|---|---|---|---|---|
| football-data.org | 12 competitions, delayed scores, about 10 req/min; attribution required ("Football data provided by the Football-Data.org API") | Paid tiers | Not stated for the free tier. **Confirm with the provider** | Adapter implemented; needs `FOOTBALL_DATA_API_KEY` |
| CricketData.org (cricapi) | Free key with a daily hit limit (reported) | Yes (paid for higher volume) | Confirm | Adapter implemented, **untested** without a key |
| TheSportsDB | Test key for development | Limited | Patreon tiers | Not used |
| API-Football / Sportmonks | Free trials or limited tiers | Yes | Paid | Upgrade path |
| Unofficial endpoints (e.g. undocumented ESPN JSON) | — | — | **Terms unclear: not used** | Rejected |

**Rule:** RocNews never shows simulated or scraped live scores. Without a configured provider, the Sports Centre shows news only and a clear "Live data provider not configured" state.

## 5. AI: Anthropic Claude

> **Changed 2026-12-12:** the owner chose Google Gemini as the AI in use (`GEMINI_API_KEY`, default model `gemini-4-hydrogen`, $1.50 / $7.50 per MTok on the paid tier, free tier with daily limits where Google may use the content to improve its products; source aistudio.google.com/docs/models and /docs/pricing, read 2026-12-12). The Claude path below stays available with `AI_PROVIDER=anthropic`.

| Model | Input $/MTok | Output $/MTok | Role |
|---|---|---|---|
| `claude-opus-5-5` (default) | $4.00 | $20.00 | Story synthesis, Ask RocNews, opportunity extraction, daily brief "what to watch" |

_Source: Anthropic model table cached 2026-11-03. The model is configurable through `ANTHROPIC_MODEL`. Server-side refusal fallback (`fallbacks: "default"`) is enabled._

Cost controls: deterministic fallbacks for every AI feature; enrichment limited per run; Ask RocNews rate-limited; prompt caching of the stable system prompt.

## 6. Notifications & email

| Provider | Free tier (reported) | Notes |
|---|---|---|
| Resend | About 3,000 emails/month on the free plan | Chosen; needs domain verification |
| Postmark | Trial credits | Strong deliverability for transactional email |
| Web Push (VAPID) | Free | Planned; in-app notifications ship first |

## 7. Licensing & attribution obligations (implemented)

- Every story shows the publisher name, original URL, publication date and a short excerpt (at most about 300 characters).
- No full-text storage. Raw items store title, link, date, a snippet (at most 600 characters) and minimal metadata.
- arXiv attribution line on research pages; football-data.org attribution wherever its data appears.
- Publisher images are **not** shown by default (`SHOW_PUBLISHER_IMAGES=false`); stories show a credited, freely licensed topic photo instead. The owner can switch publisher pictures on (see SECURITY.md §3).
- robots.txt is honoured for every fetched host (RocNewsBot user agent, cached per host).
