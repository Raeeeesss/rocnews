# RocNews — Product Requirements (v1, updated for the IT-only relaunch)

> **Relaunch, 2026-12-11:** RocNews now covers technology only: 9 categories (AI, developers, apps & platforms, devices, security, startups, launches & tools, research, tech industry) plus an India Tech section. It is paid-only ($1/month via Dodo Payments), allows one active device per account, and is an installable web app with push alerts. World, business, sports, Kerala and policy sections were removed; their old links redirect into the tech feed. See `docs/product/MONETISATION.md` and `docs/operations/BILLING-AND-ALERTS.md`.

**Product:** RocNews, a Rocduert product · **Tagline:** Know What Matters. Before You Miss It.
**Promise:** RocNews helps people discover what matters, understand why it matters and act before they miss it.

## 1. Users & jobs to be done

| Persona | Primary job | What "success" looks like |
|---|---|---|
| Founder (India/Kerala first, then global) | Never miss credits, grants, accelerators or deadlines that fit my company | Finds 2+ relevant, *eligible* opportunities per month; gets a reminder before each deadline |
| Developer | Keep up with tools, models, frameworks and security issues without doom-scrolling | 5-minute daily brief; knows the maturity and licence of anything new |
| Student / researcher | Discover papers, fellowships, scholarships and internships | Saved collections; India-eligible fellowships surfaced |
| Business owner / analyst | Understand funding, regulation and market shifts | "Why it matters" on every business story; follow companies |
| IT professional | Know about launches, security fixes, price changes and free offers the moment they happen | Gets a push alert for things they can act on (update, apply, claim, migrate) within minutes |
| Tech enthusiast | What important things happened in tech today | Clear top stories with evidence and no clickbait |

## 2. Core principles (non-negotiable)

1. **Evidence over popularity.** Ranking uses credibility, corroboration, recency, urgency and opportunity value. Popularity alone never ranks.
2. **Never fabricate.** No invented news, URLs, citations, scores, injuries, transfers or eligibility. Missing data is shown as missing.
3. **Expired is never open.** Opportunity status is computed from deadlines on every read.
4. **Link out, don't republish.** Short excerpts plus original synthesis; publishers are always credited and linked.
5. **Fact ≠ inference.** AI output separates facts, inference, uncertainty and missing data, with citations validated against retrieved sources.
6. **Explain recommendations.** Every personalised item can say why it was shown.

## 3. Functional requirements

### 3.1 Content
- **Stories:** headline, publisher(s), publication date, event date, category, region(s), synthesis sections (what happened · why it matters · who is affected · what next · limitations), sources with tier and primary flag, verification status, confidence, last-verified date, related stories, correction notes.
- **Opportunities:** all fields in Master Prompt §4.3, including multiple deadlines, status history, versions, page-change monitoring, India and Kerala eligibility, and confidence.
- **Discoveries:** repos, models, papers and products with maturity (announced → production-ready, plus rumoured), licence and metrics.
- **Act now:** stories a reader can act on (security updates, deadlines, free credits, price changes, betas), shown first and alerted by push.

### 3.2 Pages
All 37 pages from Master Prompt §18. Category pages share one template; each has its own metadata and empty state.

### 3.3 Personalisation
Country, region, language, interests (tech categories), industry, career, startup stage, keyword alerts, alert level (act-now only, important, everything, off), notification types and opportunity preferences. Presets for common tech roles. All optional.

### 3.4 Engagement & action
Bookmarks (stories and opportunities) with notes, collections, application tracking (interested → applied → outcome), deadline reminders (configurable days before), following entities (companies, products, topics), in-app notifications and push alerts on the reader's device, plus an email digest when configured.

### 3.5 Intelligence
- Ingestion → normalisation → deduplication → clustering → entities → categories → scoring → publication rules → monitoring.
- Daily brief with 10 sections; repeats are excluded unless a story changed meaningfully.
- Ask RocNews: retrieval over RocNews data only, with citations. Without an AI key it degrades to grouped, cited search results.

### 3.6 Administration
Dashboard, sources (CRUD, health, fetch now), editorial queue (publish, hide, retract, verify, correct, merge), opportunities (CRUD, deadlines, status override with reason, verify, candidate queue, page-change review), jobs (runs, manual trigger, failures), users (roles), corrections reports and audit log.

## 4. Non-functional requirements

| Area | Requirement |
|---|---|
| Performance | Server-rendered pages; under 200 ms database time for typical page queries at launch scale; indexes on every list query |
| Accessibility | WCAG 2.2 AA intent: semantic landmarks, focus styles, minimum 16 px body text, colour contrast of 4.5:1 or better, status communicated by text and not only colour |
| Security | RLS on all user data; roles (reader, editor, admin); rate limiting; CSRF-safe server actions; input validation with zod; untrusted content rendered as text only; secrets server-side only |
| Reliability | Idempotent jobs (unique constraints, upserts), job locks, retries with backoff, per-source failure backoff, job run logs |
| Privacy | Minimal personal data; no third-party trackers; deletion on request; email used only for auth and opted-in notifications |
| SEO | Metadata, canonicals, Open Graph, sitemap, robots, NewsArticle JSON-LD on substantive stories only; thin pages are `noindex` |
| Compliance | Respect robots.txt and API terms; attribution; corrections policy; sponsored content labelled and excluded from ranking |

## 5. Out of scope for v1 (planned)
Native mobile apps, web push, multilingual UI (Malayalam and Hindi), team plans and billing, semantic vector search, social login.

## 6. Acceptance checks (v1)
- An opportunity whose last deadline is in the past renders as CLOSED even when its stored status says OPEN.
- A draft or hidden story is not readable by anonymous users, including through direct database access as `anon` (RLS).
- User A cannot read user B's bookmarks, collections, tracking or notifications (RLS).
- Ask RocNews never returns a citation index that wasn't in the retrieved set.
- Ingestion run twice on the same feed creates no duplicate raw items or stories.
- Every published story links to at least one original source URL.
