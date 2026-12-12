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

- **107** sources in the registry, **105** active, **2** inactive (reasons below).
- By tier: tier 2: 48 · tier 1: 47 · tier 3: 10
- By region: global: 99 · india: 6
- By kind: rss: 74 · youtube: 21 · atom: 3 · api_hn: 2 · sitemap: 1 · api_arxiv: 1 · api_hf_papers: 1 · api_hf_models: 1 · api_github: 1

**Region scope.** `section` feeds (e.g. a Kerala section) tag every item with their region.
`mixed` feeds (an Indian outlet's top stories) tag India/Kerala only when the item itself mentions it;
otherwise the item is treated as global.

## ai

| Source | Publisher | Tier | Region (scope) | Kind | Every | Status |
|---|---|---|---|---|---|---|
| [Anthropic — News](https://www.anthropic.com/news) | Anthropic | 1 | global (section) | sitemap | 10 min | active (No RSS feed; new /news/ URLs are read from the sitemap (robots.txt allows all). Titles and dates come from each page’s metadata.) |
| [Anthropic — YouTube](https://www.youtube.com/channel/UCrDwWp7EBBv4NwvScIpBDOA) | Anthropic | 1 | global (section) | youtube | 10 min | active |
| [AWS — Machine Learning blog](https://aws.amazon.com/blogs/machine-learning/) | Amazon Web Services | 1 | global (section) | rss | 120 min | active |
| [Google — AI blog](https://blog.google/technology/ai/) | Google | 1 | global (section) | rss | 15 min | active |
| [Google DeepMind — Blog](https://deepmind.google/discover/blog/) | Google DeepMind | 1 | global (section) | rss | 30 min | inactive: Responded 200 on 2026-12-10 but with 0 parseable items; verify the feed format. |
| [Google DeepMind — YouTube](https://www.youtube.com/channel/UCP7jMXSY2xbc3KCAE0MHQ-A) | Google | 1 | global (section) | youtube | 10 min | active |
| [Hugging Face — Blog](https://huggingface.co/blog) | Hugging Face | 1 | global (section) | rss | 60 min | active |
| [Hugging Face — YouTube](https://www.youtube.com/channel/UCHlNU7kIZhRgSbhHvFoy72w) | Hugging Face | 1 | global (section) | youtube | 10 min | active |
| [NVIDIA — Blog](https://blogs.nvidia.com/) | NVIDIA | 1 | global (section) | rss | 60 min | active |
| [NVIDIA — YouTube](https://www.youtube.com/channel/UCHuiy8bXnmK5nisYHUd1J5g) | NVIDIA | 1 | global (section) | youtube | 10 min | active |
| [OpenAI — News](https://openai.com/news/) | OpenAI | 1 | global (section) | rss | 10 min | active |
| [OpenAI — YouTube](https://www.youtube.com/channel/UCXZCJLdBC09xxGZ6gcdrc6A) | OpenAI | 1 | global (section) | youtube | 10 min | active |
| [Analytics India Magazine](https://analyticsindiamag.com/) | Analytics India Magazine | 2 | india (mixed) | rss | 30 min | active |
| [Ars Technica — AI](https://arstechnica.com/ai/) | Ars Technica | 2 | global (section) | rss | 15 min | active |
| [MIT Technology Review](https://www.technologyreview.com/) | MIT Technology Review | 2 | global (section) | rss | 60 min | active |
| [TechCrunch — AI](https://techcrunch.com/category/artificial-intelligence/) | TechCrunch | 2 | global (section) | rss | 10 min | active |
| [The Verge — AI](https://www.theverge.com/ai-artificial-intelligence) | The Verge | 2 | global (section) | rss | 15 min | active |
| [Hugging Face — Trending models](https://huggingface.co/models) | Hugging Face | 3 | global (section) | api_hf_models | 360 min | active |
| [Import AI](https://importai.substack.com/) | Jack Clark | 3 | global (section) | rss | 360 min | active |
| [Latent Space](https://www.latent.space/) | Latent Space | 3 | global (section) | rss | 120 min | active |
| [Simon Willison’s Weblog](https://simonwillison.net/) | Simon Willison | 3 | global (section) | atom | 30 min | active |

## apps

| Source | Publisher | Tier | Region (scope) | Kind | Every | Status |
|---|---|---|---|---|---|---|
| [Android — YouTube](https://www.youtube.com/channel/UC9M7-jzdU8CVrQo1JwmIdWA) | Google | 1 | global (section) | youtube | 10 min | active |
| [Google — The Keyword](https://blog.google/) | Google | 1 | global (section) | rss | 10 min | active |
| [Google — YouTube](https://www.youtube.com/channel/UCK8sQmJBp8GCxrOtXWBpyEA) | Google | 1 | global (section) | youtube | 10 min | active |
| [Meta — Newsroom](https://about.fb.com/news/) | Meta | 1 | global (section) | rss | 10 min | active |
| [Meta — YouTube](https://www.youtube.com/channel/UC04FyDIvYXNecpbG8gyOw4A) | Meta | 1 | global (section) | youtube | 10 min | active |
| [9to5Google](https://9to5google.com/) | 9to5Google | 2 | global (section) | rss | 15 min | active |
| [Android Police](https://www.androidpolice.com/) | Android Police | 2 | global (section) | rss | 15 min | active |
| [Platformer](https://www.platformer.news/) | Platformer | 2 | global (section) | rss | 120 min | active |
| [TechCrunch — Apps](https://techcrunch.com/category/apps/) | TechCrunch | 2 | global (section) | rss | 15 min | active |
| [WABetaInfo](https://wabetainfo.com/) | WABetaInfo | 2 | global (section) | rss | 10 min | active (Tracks WhatsApp beta builds and feature rollouts, often days before official announcements.) |
| [XDA](https://www.xda-developers.com/) | XDA | 2 | global (section) | rss | 15 min | active |

## developers

| Source | Publisher | Tier | Region (scope) | Kind | Every | Status |
|---|---|---|---|---|---|---|
| [Amazon Web Services — YouTube](https://www.youtube.com/channel/UCd6MoB9NC6uYN2grvUNT-Zg) | Amazon Web Services | 1 | global (section) | youtube | 10 min | active |
| [Android Developers — Blog](https://android-developers.googleblog.com/) | Google | 1 | global (section) | rss | 120 min | active |
| [Apple Developer — News](https://developer.apple.com/news/) | Apple | 1 | global (section) | rss | 120 min | active |
| [AWS News Blog](https://aws.amazon.com/blogs/aws/) | Amazon Web Services | 1 | global (section) | rss | 60 min | active |
| [Chrome for Developers — Blog](https://developer.chrome.com/blog) | Google | 1 | global (section) | rss | 360 min | active |
| [Cloudflare — Blog](https://blog.cloudflare.com/) | Cloudflare | 1 | global (section) | rss | 60 min | active |
| [Cloudflare — YouTube](https://www.youtube.com/channel/UCgv3xMy6kECn0boYP9d2o-g) | Cloudflare | 1 | global (section) | youtube | 10 min | active |
| [GitHub — Blog](https://github.blog/) | GitHub | 1 | global (section) | rss | 60 min | active |
| [GitHub — Changelog](https://github.blog/changelog/) | GitHub | 1 | global (section) | rss | 30 min | active |
| [GitHub — YouTube](https://www.youtube.com/channel/UC7c3Kb6jYCRj4JOHHZTxKsQ) | GitHub | 1 | global (section) | youtube | 10 min | active |
| [Google Cloud — Blog](https://cloud.google.com/blog) | Google | 1 | global (section) | rss | 60 min | active |
| [Google for Developers — YouTube](https://www.youtube.com/channel/UC_x5XG1OV2P6uZZ5FSM9Ttw) | Google | 1 | global (section) | youtube | 10 min | active |
| [Meta — Engineering](https://engineering.fb.com/) | Meta | 1 | global (section) | rss | 180 min | active |
| [Microsoft — Developer blogs](https://devblogs.microsoft.com/) | Microsoft | 1 | global (section) | rss | 120 min | active |
| [Stripe — Blog](https://stripe.com/blog) | Stripe | 1 | global (section) | rss | 180 min | active |
| [Supabase — Blog](https://supabase.com/blog) | Supabase | 1 | global (section) | rss | 180 min | active |
| [Supabase — YouTube](https://www.youtube.com/channel/UCNTVzV1InxHV-YR0fSajqPQ) | Supabase | 1 | global (section) | youtube | 10 min | active |
| [Vercel — Blog & changelog](https://vercel.com/blog) | Vercel | 1 | global (section) | atom | 120 min | active |
| [Vercel — YouTube](https://www.youtube.com/channel/UCLq8gNoee7oXM7MvTdjyQvA) | Vercel | 1 | global (section) | youtube | 10 min | active |
| [InfoQ](https://www.infoq.com/) | InfoQ | 2 | global (section) | rss | 60 min | active |
| [The New Stack](https://thenewstack.io/) | The New Stack | 2 | global (section) | rss | 60 min | active |

## devices

| Source | Publisher | Tier | Region (scope) | Kind | Every | Status |
|---|---|---|---|---|---|---|
| [Apple — Newsroom](https://www.apple.com/newsroom/) | Apple | 1 | global (section) | rss | 15 min | active |
| [Apple — YouTube](https://www.youtube.com/channel/UCE_M8A5yxnLfW0KghEeajjw) | Apple | 1 | global (section) | youtube | 10 min | active |
| [Samsung — YouTube](https://www.youtube.com/channel/UCWwgaK7x0_FR1goeSRazfsQ) | Samsung | 1 | global (section) | youtube | 10 min | active |
| [9to5Mac](https://9to5mac.com/) | 9to5Mac | 2 | global (section) | rss | 15 min | active |
| [Android Authority](https://www.androidauthority.com/) | Android Authority | 2 | global (section) | rss | 15 min | active |
| [Engadget](https://www.engadget.com/) | Engadget | 2 | global (section) | rss | 15 min | active |
| [Engadget — YouTube](https://www.youtube.com/channel/UC-6OW5aJYBFM33zXQlBKPNA) | Engadget | 2 | global (section) | youtube | 10 min | active |
| [MacRumors](https://www.macrumors.com/) | MacRumors | 2 | global (section) | rss | 15 min | active |
| [The Verge — YouTube](https://www.youtube.com/channel/UCddiUEpeqJcYeBxX1IVBKvQ) | The Verge | 2 | global (section) | youtube | 10 min | active |
| [Tom’s Hardware](https://www.tomshardware.com/) | Tom’s Hardware | 2 | global (section) | rss | 30 min | active |

## industry

| Source | Publisher | Tier | Region (scope) | Kind | Every | Status |
|---|---|---|---|---|---|---|
| [Microsoft — Official blog](https://blogs.microsoft.com/) | Microsoft | 1 | global (section) | rss | 30 min | active |
| [Microsoft — YouTube](https://www.youtube.com/channel/UCFtEEv80fQVKkD4h1PF-Xqw) | Microsoft | 1 | global (section) | youtube | 10 min | active |
| [404 Media](https://www.404media.co/) | 404 Media | 2 | global (section) | rss | 60 min | active |
| [Ars Technica](https://arstechnica.com/) | Ars Technica | 2 | global (section) | rss | 15 min | active |
| [BBC News — Technology](https://www.bbc.com/news/technology) | BBC | 2 | global (section) | rss | 30 min | active |
| [Economic Times — Tech](https://economictimes.indiatimes.com/tech) | The Economic Times | 2 | india (mixed) | rss | 15 min | active |
| [Mint — Technology](https://www.livemint.com/technology) | Mint | 2 | india (mixed) | rss | 30 min | active |
| [Rest of World](https://restofworld.org/) | Rest of World | 2 | global (section) | rss | 60 min | active |
| [SiliconANGLE](https://siliconangle.com/) | SiliconANGLE | 2 | global (section) | rss | 30 min | active |
| [TechCrunch](https://techcrunch.com/) | TechCrunch | 2 | global (section) | rss | 10 min | active |
| [TechCrunch — YouTube](https://www.youtube.com/channel/UCCjyq_K1Xwfg8Lndy7lKMpA) | TechCrunch | 2 | global (section) | youtube | 10 min | active |
| [The Guardian — Technology](https://www.theguardian.com/uk/technology) | The Guardian | 2 | global (section) | rss | 30 min | active |
| [The Hindu — Technology](https://www.thehindu.com/sci-tech/technology/) | The Hindu | 2 | india (mixed) | rss | 60 min | active |
| [The Information](https://www.theinformation.com/) | The Information | 2 | global (section) | rss | 30 min | active (Subscription publication: headlines and feed summaries only.) |
| [The Next Web](https://thenextweb.com/) | The Next Web | 2 | global (section) | rss | 30 min | active |
| [The Register](https://www.theregister.com/) | The Register | 2 | global (section) | atom | 30 min | inactive: robots.txt is default-deny for unlisted crawlers and requires a content licence (checked 2026-12-10). Do not enable without a licence. |
| [The Verge](https://www.theverge.com/) | The Verge | 2 | global (section) | rss | 10 min | active |
| [WIRED](https://www.wired.com/) | WIRED | 2 | global (section) | rss | 60 min | active |
| [WIRED — YouTube](https://www.youtube.com/channel/UCftwRNsjfRo08xYE31tkiyw) | WIRED | 2 | global (section) | youtube | 10 min | active |
| [ZDNET](https://www.zdnet.com/) | ZDNET | 2 | global (section) | rss | 30 min | active |
| [Hacker News — Top stories](https://news.ycombinator.com/) | Hacker News (Y Combinator) | 3 | global (section) | api_hn | 15 min | active (Official Firebase API. Community signal; items scoring at least 150 points are ingested; non-tech items are skipped.) |
| [Techmeme](https://www.techmeme.com/) | Techmeme | 3 | global (section) | rss | 15 min | active (Aggregator: links point to the original publishers.) |

## research

| Source | Publisher | Tier | Region (scope) | Kind | Every | Status |
|---|---|---|---|---|---|---|
| [arXiv — AI/ML/CL/CV/RO](https://arxiv.org/) | arXiv (Cornell University) | 1 | global (section) | api_arxiv | 360 min | active (API terms: at most 1 request every 3 seconds.) |
| [Microsoft Research — Blog](https://www.microsoft.com/en-us/research/blog/) | Microsoft | 1 | global (section) | rss | 180 min | active |
| [Hugging Face — Daily Papers](https://huggingface.co/papers) | Hugging Face | 3 | global (section) | api_hf_papers | 360 min | active |

## security

| Source | Publisher | Tier | Region (scope) | Kind | Every | Status |
|---|---|---|---|---|---|---|
| [CISA — Cybersecurity Advisories](https://www.cisa.gov/news-events/cybersecurity-advisories) | CISA (US Government) | 1 | global (section) | rss | 30 min | active |
| [Google Project Zero](https://googleprojectzero.blogspot.com/) | Google | 1 | global (section) | rss | 360 min | active |
| [BleepingComputer](https://www.bleepingcomputer.com/) | BleepingComputer | 2 | global (section) | rss | 15 min | active |
| [Krebs on Security](https://krebsonsecurity.com/) | Brian Krebs | 2 | global (section) | rss | 120 min | active |
| [SecurityWeek](https://www.securityweek.com/) | SecurityWeek | 2 | global (section) | rss | 30 min | active |
| [The Hacker News](https://thehackernews.com/) | The Hacker News | 2 | global (section) | rss | 15 min | active |
| [The Record](https://therecord.media/) | Recorded Future News | 2 | global (section) | rss | 30 min | active |

## startups

| Source | Publisher | Tier | Region (scope) | Kind | Every | Status |
|---|---|---|---|---|---|---|
| [Y Combinator — Blog](https://www.ycombinator.com/blog) | Y Combinator | 1 | global (section) | rss | 180 min | active |
| [Crunchbase News](https://news.crunchbase.com/) | Crunchbase News | 2 | global (section) | rss | 30 min | active (Funding rounds and new companies.) |
| [Inc42](https://inc42.com/) | Inc42 | 2 | india (section) | rss | 15 min | active |
| [Sifted](https://sifted.eu/) | Sifted | 2 | global (section) | rss | 60 min | active |
| [TechCrunch — Startups](https://techcrunch.com/category/startups/) | TechCrunch | 2 | global (section) | rss | 15 min | active |
| [TechCrunch — Venture](https://techcrunch.com/category/venture/) | TechCrunch | 2 | global (section) | rss | 15 min | active |
| [YourStory](https://yourstory.com/) | YourStory | 2 | india (section) | rss | 30 min | active |

## tools

| Source | Publisher | Tier | Region (scope) | Kind | Every | Status |
|---|---|---|---|---|---|---|
| [Linear — Changelog](https://linear.app/changelog) | Linear | 1 | global (section) | rss | 360 min | active |
| [Notion — Releases](https://www.notion.com/releases) | Notion | 1 | global (section) | rss | 360 min | active |
| [GitHub — Fast-rising new repositories](https://github.com/) | GitHub | 3 | global (section) | api_github | 360 min | active (Search API without a token: 10 requests/min. Set GITHUB_TOKEN for 30/min.) |
| [Hacker News — Show HN](https://news.ycombinator.com/show) | Hacker News (Y Combinator) | 3 | global (section) | api_hn | 15 min | active (Official Firebase API. New products people are launching (Show HN) and Y Combinator companies (Launch HN), once the community has upvoted them.) |
| [Product Hunt — Launches](https://www.producthunt.com/) | Product Hunt | 3 | global (section) | atom | 60 min | active (Public feed used for discovery only (titles + links). API use needs a token; the API terms restrict commercial use.) |

## Adding a source

1. Confirm the publisher permits automated access (robots.txt, terms) and that a feed or documented API exists.
2. Add an entry to `db/seed/sources.js` with an honest tier, then run `npm run db:seed` and `node scripts/gen-source-directory.mjs`.
3. Run `npm run jobs:run -- ingest --slugs=<slug> --force` and check the result in Admin → Sources.
