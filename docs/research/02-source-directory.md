# RocNews — Source Directory

_Generated from `db/seed/sources.js` by `node scripts/gen-source-directory.mjs`. Do not edit by hand._

Feed URLs marked active were fetched successfully (HTTP 200 with parseable items) on 2026-12-10.
RocNews stores only the headline, link, publication date and a short publisher-provided snippet per item,
always links to the original, and honours each site's robots.txt. Full articles are never stored or reproduced.

## Tier model

| Tier | Meaning | Publication rule |
|---|---|---|
| 1 | Official / primary: the organisation’s own announcements, government bodies, papers | Publishes automatically; can confirm a story on its own |
| 2 | Established news organisations and specialist publications | Publishes automatically; two independent publishers = corroborated |
| 3 | Expert, community and aggregator signal | Publishes, labelled single-source / low confidence until corroborated |
| 4 | Social / unverified: discovery only, never establishes a fact on its own | Never publishes alone: waits in the editorial queue for a tier ≤ 3 source |

## Summary

- **77** sources in the registry, **69** active, **8** inactive (reasons below).
- By tier: tier 2: 49 · tier 1: 14 · tier 3: 6
- By region: global: 53 · india: 14 · kerala: 2
- By kind: rss: 62 · atom: 2 · api_hn: 1 · api_arxiv: 1 · api_hf_papers: 1 · api_hf_models: 1 · api_github: 1

**Region scope.** `section` feeds (e.g. a Kerala section) tag every item with their region.
`mixed` feeds (an Indian outlet's top stories) tag India/Kerala only when the item itself mentions it;
otherwise the item is treated as global.

## ai

| Source | Publisher | Tier | Region (scope) | Kind | Every | Status |
|---|---|---|---|---|---|---|
| [Google — AI blog](https://blog.google/technology/ai/) | Google | 1 | global (section) | rss | 60 min | active |
| [Google DeepMind — Blog](https://deepmind.google/discover/blog/) | Google DeepMind | 1 | global (section) | rss | 30 min | inactive: Responded 200 on 2026-12-10 but with 0 parseable items; verify the feed format. |
| [Hugging Face — Blog](https://huggingface.co/blog) | Hugging Face | 1 | global (section) | rss | 120 min | active |
| [NVIDIA — Blog](https://blogs.nvidia.com/) | NVIDIA | 1 | global (section) | rss | 120 min | active |
| [OpenAI — News](https://openai.com/news/) | OpenAI | 1 | global (section) | rss | 60 min | active |
| [Hugging Face — Trending models](https://huggingface.co/models) | Hugging Face | 3 | global (section) | api_hf_models | 360 min | active |

## business

| Source | Publisher | Tier | Region (scope) | Kind | Every | Status |
|---|---|---|---|---|---|---|
| [BBC News — Business](https://www.bbc.com/news/business) | BBC | 2 | global (section) | rss | 30 min | active |
| [Mint — News](https://www.livemint.com/) | Mint | 2 | india (mixed) | rss | 30 min | active |
| [The Guardian — Business](https://www.theguardian.com/uk/business) | The Guardian | 2 | global (section) | rss | 30 min | active |
| [The Hindu — Business](https://www.thehindu.com/business/) | The Hindu | 2 | india (mixed) | rss | 30 min | active |

## climate

| Source | Publisher | Tier | Region (scope) | Kind | Every | Status |
|---|---|---|---|---|---|---|
| [The Guardian — Environment](https://www.theguardian.com/environment) | The Guardian | 2 | global (section) | rss | 60 min | active |

## cricket

| Source | Publisher | Tier | Region (scope) | Kind | Every | Status |
|---|---|---|---|---|---|---|
| [CricketData.org — Current matches](https://cricketdata.org/) | CricketData.org | 1 | global (section) | api_cricketdata | 60 min | inactive: Requires CRICKETDATA_API_KEY. Adapter is implemented but has not been tested against the live API. |
| [BBC Sport — Cricket](https://www.bbc.com/sport/cricket) | BBC | 2 | global (section) | rss | 30 min | active |
| [ESPNcricinfo — Stories](https://www.espncricinfo.com/) | ESPNcricinfo | 2 | global (section) | rss | 20 min | active |
| [The Hindu — Cricket](https://www.thehindu.com/sport/cricket/) | The Hindu | 2 | india (mixed) | rss | 30 min | active |

## football

| Source | Publisher | Tier | Region (scope) | Kind | Every | Status |
|---|---|---|---|---|---|---|
| [football-data.org — Fixtures, results & standings](https://www.football-data.org/) | football-data.org | 1 | global (section) | api_football_data | 60 min | inactive: Requires FOOTBALL_DATA_API_KEY. Free tier: 12 competitions, delayed scores, about 10 requests/min. Confirm commercial terms with the provider. |
| [BBC Sport — Football](https://www.bbc.com/sport/football) | BBC | 2 | global (section) | rss | 20 min | active |
| [ESPN — Soccer](https://www.espn.com/soccer/) | ESPN | 2 | global (section) | rss | 30 min | active |
| [The Guardian — Football](https://www.theguardian.com/football) | The Guardian | 2 | global (section) | rss | 30 min | active |
| [The Hindu — Football](https://www.thehindu.com/sport/football/) | The Hindu | 2 | india (mixed) | rss | 30 min | active |

## health

| Source | Publisher | Tier | Region (scope) | Kind | Every | Status |
|---|---|---|---|---|---|---|
| [WHO — News](https://www.who.int/news) | World Health Organization | 1 | global (section) | rss | 120 min | active |

## more-sports

| Source | Publisher | Tier | Region (scope) | Kind | Every | Status |
|---|---|---|---|---|---|---|
| [BBC Sport — Athletics](https://www.bbc.com/sport/athletics) | BBC | 2 | global (section) | rss | 120 min | active |

## motorsport

| Source | Publisher | Tier | Region (scope) | Kind | Every | Status |
|---|---|---|---|---|---|---|
| [Autosport — F1](https://www.autosport.com/f1/) | Autosport | 2 | global (section) | rss | 60 min | active |
| [BBC Sport — Formula 1](https://www.bbc.com/sport/formula1) | BBC | 2 | global (section) | rss | 60 min | active |

## policy

| Source | Publisher | Tier | Region (scope) | Kind | Every | Status |
|---|---|---|---|---|---|---|
| [Press Information Bureau](https://pib.gov.in/) | Government of India (PIB) | 1 | india (section) | rss | 30 min | inactive: Returned HTTP 403 to automated requests on 2026-12-10. Needs an alternative access method or permission. |

## research

| Source | Publisher | Tier | Region (scope) | Kind | Every | Status |
|---|---|---|---|---|---|---|
| [arXiv — AI/ML/CL/CV/RO](https://arxiv.org/) | arXiv (Cornell University) | 1 | global (section) | api_arxiv | 360 min | active (API terms: at most 1 request every 3 seconds.) |
| [BBC News — Science & Environment](https://www.bbc.com/news/science_and_environment) | BBC | 2 | global (section) | rss | 60 min | active |
| [Nature — Latest](https://www.nature.com/) | Nature | 2 | global (section) | rss | 120 min | active |
| [The Guardian — Science](https://www.theguardian.com/science) | The Guardian | 2 | global (section) | rss | 60 min | active |
| [Hugging Face — Daily Papers](https://huggingface.co/papers) | Hugging Face | 3 | global (section) | api_hf_papers | 360 min | active |
| [ScienceDaily — All](https://www.sciencedaily.com/) | ScienceDaily | 3 | global (section) | rss | 120 min | active (Largely institutional press releases; tier 3.) |

## security

| Source | Publisher | Tier | Region (scope) | Kind | Every | Status |
|---|---|---|---|---|---|---|
| [CISA — Cybersecurity Advisories](https://www.cisa.gov/news-events/cybersecurity-advisories) | CISA (US Government) | 1 | global (section) | rss | 60 min | active |
| [BleepingComputer](https://www.bleepingcomputer.com/) | BleepingComputer | 2 | global (section) | rss | 30 min | active |

## sports

| Source | Publisher | Tier | Region (scope) | Kind | Every | Status |
|---|---|---|---|---|---|---|
| [BBC Sport](https://www.bbc.com/sport) | BBC | 2 | global (section) | rss | 20 min | active |
| [ESPN — Top headlines](https://www.espn.com/) | ESPN | 2 | global (section) | rss | 30 min | active |
| [Sportstar](https://sportstar.thehindu.com/) | Sportstar (The Hindu Group) | 2 | india (mixed) | rss | 30 min | active |
| [The Guardian — Sport](https://www.theguardian.com/uk/sport) | The Guardian | 2 | global (section) | rss | 30 min | active |
| [The Hindu — Sport](https://www.thehindu.com/sport/) | The Hindu | 2 | india (mixed) | rss | 30 min | active |

## startups

| Source | Publisher | Tier | Region (scope) | Kind | Every | Status |
|---|---|---|---|---|---|---|
| [Grants.gov — New opportunities](https://www.grants.gov/) | US Government | 1 | global (section) | rss | 30 min | inactive: Returned an HTML page instead of RSS on 2026-12-10; use the Grants.gov API instead. |
| [Y Combinator — Blog](https://www.ycombinator.com/blog) | Y Combinator | 1 | global (section) | rss | 180 min | active |
| [Inc42](https://inc42.com/) | Inc42 | 2 | india (section) | rss | 30 min | active |
| [TechCrunch — Startups](https://techcrunch.com/category/startups/) | TechCrunch | 2 | global (section) | rss | 30 min | active |
| [YourStory](https://yourstory.com/) | YourStory | 2 | india (section) | rss | 30 min | active |

## technology

| Source | Publisher | Tier | Region (scope) | Kind | Every | Status |
|---|---|---|---|---|---|---|
| [AWS News Blog](https://aws.amazon.com/blogs/aws/) | Amazon Web Services | 1 | global (section) | rss | 120 min | active |
| [Cloudflare — Blog](https://blog.cloudflare.com/) | Cloudflare | 1 | global (section) | rss | 120 min | active |
| [GitHub — Blog](https://github.blog/) | GitHub | 1 | global (section) | rss | 120 min | active |
| [Ars Technica](https://arstechnica.com/) | Ars Technica | 2 | global (section) | rss | 30 min | active |
| [BBC News — Technology](https://www.bbc.com/news/technology) | BBC | 2 | global (section) | rss | 30 min | active |
| [Economic Times — Tech](https://economictimes.indiatimes.com/tech) | The Economic Times | 2 | india (mixed) | rss | 30 min | active |
| [MIT Technology Review](https://www.technologyreview.com/) | MIT Technology Review | 2 | global (section) | rss | 60 min | active |
| [Rest of World](https://restofworld.org/) | Rest of World | 2 | global (section) | rss | 60 min | active |
| [TechCrunch](https://techcrunch.com/) | TechCrunch | 2 | global (section) | rss | 20 min | active |
| [The Guardian — Technology](https://www.theguardian.com/uk/technology) | The Guardian | 2 | global (section) | rss | 30 min | active |
| [The Hindu — Technology](https://www.thehindu.com/sci-tech/technology/) | The Hindu | 2 | india (mixed) | rss | 60 min | active |
| [The Register](https://www.theregister.com/) | The Register | 2 | global (section) | atom | 30 min | inactive: robots.txt is default-deny for unlisted crawlers and requires a content licence (checked 2026-12-10). Do not enable without a licence. |
| [The Verge](https://www.theverge.com/) | The Verge | 2 | global (section) | rss | 30 min | active |
| [WIRED](https://www.wired.com/) | WIRED | 2 | global (section) | rss | 60 min | active |
| [Hacker News — Top stories](https://news.ycombinator.com/) | Hacker News (Y Combinator) | 3 | global (section) | api_hn | 30 min | active (Official Firebase API. Community signal; items scoring at least 150 points are ingested.) |

## tennis

| Source | Publisher | Tier | Region (scope) | Kind | Every | Status |
|---|---|---|---|---|---|---|
| [BBC Sport — Tennis](https://www.bbc.com/sport/tennis) | BBC | 2 | global (section) | rss | 60 min | active |

## tools

| Source | Publisher | Tier | Region (scope) | Kind | Every | Status |
|---|---|---|---|---|---|---|
| [GitHub — Changelog](https://github.blog/changelog/) | GitHub | 1 | global (section) | rss | 120 min | active |
| [Supabase — Blog](https://supabase.com/blog) | Supabase | 1 | global (section) | rss | 180 min | active |
| [Vercel — Blog & changelog](https://vercel.com/blog) | Vercel | 1 | global (section) | atom | 180 min | active |
| [GitHub — Fast-rising new repositories](https://github.com/) | GitHub | 3 | global (section) | api_github | 360 min | active (Search API without a token: 10 requests/min. Set GITHUB_TOKEN for 30/min.) |
| [Product Hunt — Launches](https://www.producthunt.com/) | Product Hunt | 3 | global (section) | atom | 120 min | active (Public feed used for discovery only (titles + links). API use needs a token; the API terms restrict commercial use.) |

## world

| Source | Publisher | Tier | Region (scope) | Kind | Every | Status |
|---|---|---|---|---|---|---|
| [UN News](https://news.un.org/) | United Nations | 1 | global (section) | rss | 30 min | inactive: Responded 200 on 2026-12-10 but with 0 parseable items; re-check before activating. |
| [Al Jazeera — All news](https://www.aljazeera.com/) | Al Jazeera | 2 | global (section) | rss | 15 min | active |
| [BBC News — India](https://www.bbc.com/news/world/asia/india) | BBC | 2 | india (section) | rss | 30 min | active |
| [BBC News — World](https://www.bbc.com/news/world) | BBC | 2 | global (section) | rss | 15 min | active |
| [DW — All news](https://www.dw.com/en/) | Deutsche Welle | 2 | global (section) | rss | 30 min | active |
| [NPR — World](https://www.npr.org/sections/world/) | NPR | 2 | global (section) | rss | 30 min | active |
| [Onmanorama — Kerala](https://www.onmanorama.com/news/kerala.html) | Onmanorama | 2 | kerala (section) | rss | 20 min | active |
| [The Guardian — World](https://www.theguardian.com/world) | The Guardian | 2 | global (section) | rss | 15 min | active |
| [The Hindu — Kerala](https://www.thehindu.com/news/national/kerala/) | The Hindu | 2 | kerala (section) | rss | 20 min | active |
| [The Hindu — National](https://www.thehindu.com/news/national/) | The Hindu | 2 | india (section) | rss | 15 min | active |
| [The Indian Express — India](https://indianexpress.com/section/india/) | The Indian Express | 2 | india (section) | rss | 20 min | active |
| [The New Indian Express — Kerala](https://www.newindianexpress.com/states/kerala) | The New Indian Express | 2 | kerala (section) | rss | 30 min | inactive: Feed URL returned 404 on 2026-12-10; find the current feed URL. |
| [Times of India — Top stories](https://timesofindia.indiatimes.com/) | The Times of India | 2 | india (mixed) | rss | 20 min | active |

## Adding a source

1. Confirm the publisher permits automated access (robots.txt, terms) and that a feed or documented API exists.
2. Add an entry to `db/seed/sources.js` with an honest tier, then run `npm run db:seed` and `node scripts/gen-source-directory.mjs`.
3. Run `npm run jobs:run -- ingest --slugs=<slug> --force` and check the result in Admin → Sources.
