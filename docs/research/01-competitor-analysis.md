# RocNews — Competitor & Market Analysis

_Prepared: 2026-12-10. Basis: product knowledge as of mid-2026 plus spot checks of public product pages. Product features change frequently; re-verify any specific claim before using it externally._

## 1. What we evaluated and why

RocNews sits between four markets that rarely talk to each other:

| Market | Representative products | What users get today |
|---|---|---|
| General news aggregation | Google News, Apple News, SmartNews, Flipboard, Inshorts | Headlines, light personalisation |
| Bias / source-transparency news | Ground News | Source comparison, bias ratings, "blindspots" |
| AI answer / AI news | Perplexity (Discover), Particle, Artifact (shut down 2024) | Generated summaries, Q&A |
| Feed readers / intelligence | Feedly (incl. Leo AI), Inoreader | User-curated feeds, AI filtering for professionals |
| Startup & tech intelligence | TechCrunch, Crunchbase, Dealroom, Tracxn, Inc42, YourStory | Funding news, company databases (often paid) |
| Discovery communities | Product Hunt, Hacker News, GitHub Trending, Hugging Face | Raw signal on launches, repos and models |
| Research discovery | arXiv, OpenAlex, Hugging Face Papers, Semantic Scholar | Papers, metadata, citation graphs |
| Opportunity listings | Y Combinator, Wellfound, F6S, Devpost, Grants.gov, EU Funding & Tenders, Startup India, Kerala Startup Mission, perk marketplaces (e.g. JoinSecret) | Programme pages, often siloed and frequently stale |
| Wire services & publishers | Reuters, AP, BBC, Financial Times, Rest of World, The Hindu | Original reporting (the primary sources RocNews links to) |
| Sports | ESPN, ESPNcricinfo, Cricbuzz, official league sites | Scores, fixtures, news |

## 2. Product-by-product observations

| Product | Positioning | Strengths | Weaknesses / gaps relevant to RocNews |
|---|---|---|---|
| **Google News** | Universal headline aggregation | Huge coverage, "Full Coverage" clustering, fast | Opaque ranking; no "why this matters"; no opportunity or deadline tracking; personalisation without explanation |
| **Ground News** | Source and bias transparency | Shows who covered a story, bias distribution, blindspots | Focused on political framing, not practical impact; no opportunities, tools or research |
| **Feedly / Leo** | Professional feed reader with AI prioritisation | Powerful for experts who curate sources; threat-intel vertical | Requires the user to already know their sources; setup burden; expensive tiers for AI features |
| **Perplexity Discover** | AI-generated news pages and answers | Fast synthesis, conversational follow-up | Publisher-rights disputes; summaries can blur fact vs inference; limited lifecycle tracking |
| **Particle / Artifact** | AI-personalised news apps | Multi-perspective summaries (Particle); strong personalisation (Artifact) | Artifact shut down in 2024: AI news personalisation alone was not a sustainable moat |
| **Inshorts** | 60-word news for India | Massive Indian reach, mobile-first brevity | Breadth over depth; no verification metadata; no opportunity intelligence |
| **TechCrunch** | Startup and tech journalism | Original reporting, funding scoops | Publisher, not a tracker: an announcement article never updates when a programme pauses |
| **Product Hunt** | Daily product launches | Strong maker community, early signal | Popularity-driven; no maturity labels; many launches are marketing |
| **Hacker News** | Developer community link aggregation | High-signal technical discussion | No structure, no personalisation, no regional relevance |
| **Crunchbase / Dealroom / Tracxn** | Company and funding databases | Structured data, investor graphs | Paid, data-heavy, built for analysts not readers; weak on programme lifecycle |
| **Y Combinator / Wellfound** | Accelerator and startup jobs | Authoritative for their own programmes | Single-organisation view; no cross-programme comparison |
| **F6S / perk marketplaces** | Programme and deal listings | Breadth of listings | Listings go stale; often no verification date; affiliate incentives |
| **Devpost** | Hackathons | Comprehensive hackathon listings | Single opportunity type |
| **GitHub Trending / Hugging Face** | Repos and models | Real-time developer signal | No licensing or maturity explanation for non-experts |
| **arXiv / OpenAlex** | Research infrastructure | Open, authoritative metadata | Firehose; no relevance or plain-language summary |
| **Reuters / AP / BBC / FT** | Original journalism | Tier-1 reporting, standards | Paywalls (FT); no cross-publisher comparison; no personal action layer |
| **Rest of World** | Tech outside the West | Unique Global-South tech coverage | Small volume; complementary source |
| **ESPN / ESPNcricinfo / Cricbuzz** | Sports | Live data, deep cricket coverage | Sport-only; no link to sports business/technology |
| **Government portals** (Grants.gov, EU EIC, Startup India, KSUM) | Official programme pages | Tier-1 authority | Fragmented, hard to search, no reminders, eligibility buried in PDFs |

## 3. Cross-cutting findings

1. **Nobody tracks the lifecycle of an opportunity.** Programmes are announced, filled, paused, changed and reopened. The verified example during our research: the official Claude for Startups page (claude.com/programs/startups, checked 2026-12-10) states that the current cohort is full and new applications are not being accepted. Articles and listing sites that covered the launch still show it as an open offer. DigitalOcean Startups is likewise _paused_ until an "updated program experience in early 2027". Cloudflare changed its tier values and coverage effective 1 December. **This lifecycle gap is RocNews's sharpest wedge.**
2. **"Why it matters" and "what to do next" are missing everywhere.** Aggregators show what happened. Few tell the reader who is affected or what action to take.
3. **Verification metadata is rarely visible.** Ground News shows _who_ covered a story, but almost no product shows the primary source, the verification date and the confidence.
4. **Regional depth is either absent or siloed.** Global products under-serve India and Kerala. Indian products (Inshorts, Inc42, YourStory) do not connect regional news to global opportunities and their India eligibility.
5. **AI-only products struggle on trust and economics.** Artifact's closure and Perplexity's publisher disputes show that synthesis needs rigorous attribution, short excerpts and links back to publishers.
6. **Popularity ranking hides small, urgent, valuable items.** A grant closing in three days rarely trends.

## 4. RocNews positioning

> **RocNews is the action layer on top of the world's news: it tells you what changed, why it matters to you, and what you can still act on, with the evidence attached.**

Distinctive pillars:

| Pillar | How RocNews differs |
|---|---|
| **Opportunity lifecycle tracking** | Every programme carries a status (OPEN … CLOSED), status history, versioned terms, a last-verified date, a confidence level and page-change monitoring. Expired items can never render as open, because status is computed from deadlines. |
| **Evidence-first stories** | Each story shows source tier, primary-source flag, corroboration count, verification status, the original URLs and the verification date. Inference is labelled separately from fact. |
| **Explained ranking** | The importance score has a stored breakdown (credibility, corroboration, recency, urgency, opportunity value). Recommendations say _why_ ("You follow Kerala · closes in 3 days"). |
| **Breadth with regional depth** | World, technology, AI, business, research, tools, sports, plus dedicated India and Kerala layers, with eligibility checks for Indian applicants. |
| **Act, don't just read** | Bookmarks, collections, application tracking, deadline reminders, follow companies or teams, and a daily brief that skips repeats without meaningful updates. |

## 5. Who we serve first

Initial beachhead (highest pain, reachable): **Indian and Kerala founders, developers and students** who need global opportunities with India eligibility, plus trustworthy daily technology and world news. Secondary: global founders and developers, sports followers in India (cricket and football), and investors and analysts.

## 6. Risks seen in the market

- Publisher-rights disputes (mitigation: link-out model, short excerpts, original synthesis, no full-text storage).
- Stale opportunity data (mitigation: verification dates, monitoring, confidence labels, user "report an update" flow).
- AI hallucination (mitigation: retrieval-only answers with citation validation; facts and inference separated; deterministic fallback).
- Sports data licensing (mitigation: licensed providers such as football-data.org with attribution; no scraped live scores).

## 7. Features deliberately not copied

- No political bias ratings (Ground News's core). RocNews rates source _type and tier_, not ideology.
- No infinite engagement feed. The daily brief and "nothing important is missed" are the success metrics.
- No paywalled core news. Premium is for advanced tracking and intelligence, never for basic news access.
