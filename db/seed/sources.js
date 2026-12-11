/**
 * RocNews source registry: the single source of truth for ingestion sources.
 * Every feed URL below was fetched successfully on 2026-12-10 (HTTP 200 with
 * parseable items) unless `isActive: false` (see `notes`).
 *
 * Tier model (see docs/research/02-source-directory.md):
 *   1 = official / primary (organisation's own announcements, governments, papers)
 *   2 = established news organisations & specialist publications
 *   3 = expert / community / aggregator signal
 *   4 = social / unverified (discovery only, never establishes facts)
 *
 * Usage note: RocNews stores headline, link, publication date and a short
 * publisher-provided snippet only. Full articles are never stored or reproduced.
 */

const DEFAULT_INTERVAL = 30;

/** @typedef {{slug:string,name:string,publisher:string,kind:string,feedUrl:string|null,homepageUrl:string,tier:1|2|3|4,category:string,region:'global'|'india'|'kerala',country?:string,language?:string,interval?:number,isActive?:boolean,notes?:string,attribution?:string}} SourceSeed */

/** @type {SourceSeed[]} */
export const SOURCES = [
  // ── World & public interest ─────────────────────────────────────────────
  { slug: 'bbc-world', name: 'BBC News — World', publisher: 'BBC', kind: 'rss', feedUrl: 'https://feeds.bbci.co.uk/news/world/rss.xml', homepageUrl: 'https://www.bbc.com/news/world', tier: 2, category: 'world', region: 'global', country: 'GB', interval: 15 },
  { slug: 'bbc-business', name: 'BBC News — Business', publisher: 'BBC', kind: 'rss', feedUrl: 'https://feeds.bbci.co.uk/news/business/rss.xml', homepageUrl: 'https://www.bbc.com/news/business', tier: 2, category: 'business', region: 'global', country: 'GB' },
  { slug: 'bbc-science', name: 'BBC News — Science & Environment', publisher: 'BBC', kind: 'rss', feedUrl: 'https://feeds.bbci.co.uk/news/science_and_environment/rss.xml', homepageUrl: 'https://www.bbc.com/news/science_and_environment', tier: 2, category: 'research', region: 'global', country: 'GB', interval: 60 },
  { slug: 'bbc-technology', name: 'BBC News — Technology', publisher: 'BBC', kind: 'rss', feedUrl: 'https://feeds.bbci.co.uk/news/technology/rss.xml', homepageUrl: 'https://www.bbc.com/news/technology', tier: 2, category: 'technology', region: 'global', country: 'GB' },
  { slug: 'bbc-india', name: 'BBC News — India', publisher: 'BBC', kind: 'rss', feedUrl: 'https://feeds.bbci.co.uk/news/world/asia/india/rss.xml', homepageUrl: 'https://www.bbc.com/news/world/asia/india', tier: 2, category: 'world', region: 'india', country: 'GB' },
  { slug: 'aljazeera', name: 'Al Jazeera — All news', publisher: 'Al Jazeera', kind: 'rss', feedUrl: 'https://www.aljazeera.com/xml/rss/all.xml', homepageUrl: 'https://www.aljazeera.com/', tier: 2, category: 'world', region: 'global', country: 'QA', interval: 15 },
  { slug: 'guardian-world', name: 'The Guardian — World', publisher: 'The Guardian', kind: 'rss', feedUrl: 'https://www.theguardian.com/world/rss', homepageUrl: 'https://www.theguardian.com/world', tier: 2, category: 'world', region: 'global', country: 'GB', interval: 15 },
  { slug: 'guardian-business', name: 'The Guardian — Business', publisher: 'The Guardian', kind: 'rss', feedUrl: 'https://www.theguardian.com/uk/business/rss', homepageUrl: 'https://www.theguardian.com/uk/business', tier: 2, category: 'business', region: 'global', country: 'GB' },
  { slug: 'guardian-technology', name: 'The Guardian — Technology', publisher: 'The Guardian', kind: 'rss', feedUrl: 'https://www.theguardian.com/uk/technology/rss', homepageUrl: 'https://www.theguardian.com/uk/technology', tier: 2, category: 'technology', region: 'global', country: 'GB' },
  { slug: 'guardian-environment', name: 'The Guardian — Environment', publisher: 'The Guardian', kind: 'rss', feedUrl: 'https://www.theguardian.com/environment/rss', homepageUrl: 'https://www.theguardian.com/environment', tier: 2, category: 'climate', region: 'global', country: 'GB', interval: 60 },
  { slug: 'guardian-science', name: 'The Guardian — Science', publisher: 'The Guardian', kind: 'rss', feedUrl: 'https://www.theguardian.com/science/rss', homepageUrl: 'https://www.theguardian.com/science', tier: 2, category: 'research', region: 'global', country: 'GB', interval: 60 },
  { slug: 'npr-world', name: 'NPR — World', publisher: 'NPR', kind: 'rss', feedUrl: 'https://feeds.npr.org/1004/rss.xml', homepageUrl: 'https://www.npr.org/sections/world/', tier: 2, category: 'world', region: 'global', country: 'US' },
  { slug: 'dw-all', name: 'DW — All news', publisher: 'Deutsche Welle', kind: 'rss', feedUrl: 'https://rss.dw.com/rdf/rss-en-all', homepageUrl: 'https://www.dw.com/en/', tier: 2, category: 'world', region: 'global', country: 'DE' },
  { slug: 'restofworld', name: 'Rest of World', publisher: 'Rest of World', kind: 'rss', feedUrl: 'https://restofworld.org/feed/latest/', homepageUrl: 'https://restofworld.org/', tier: 2, category: 'technology', region: 'global', interval: 60 },
  { slug: 'who-news', name: 'WHO — News', publisher: 'World Health Organization', kind: 'rss', feedUrl: 'https://www.who.int/rss-feeds/news-english.xml', homepageUrl: 'https://www.who.int/news', tier: 1, category: 'health', region: 'global', interval: 120 },
  { slug: 'nature', name: 'Nature — Latest', publisher: 'Nature', kind: 'rss', feedUrl: 'https://www.nature.com/nature.rss', homepageUrl: 'https://www.nature.com/', tier: 2, category: 'research', region: 'global', interval: 120 },
  { slug: 'sciencedaily', name: 'ScienceDaily — All', publisher: 'ScienceDaily', kind: 'rss', feedUrl: 'https://www.sciencedaily.com/rss/all.xml', homepageUrl: 'https://www.sciencedaily.com/', tier: 3, category: 'research', region: 'global', interval: 120, notes: 'Largely institutional press releases; tier 3.' },
  { slug: 'un-news', name: 'UN News', publisher: 'United Nations', kind: 'rss', feedUrl: 'https://news.un.org/feed/subscribe/en/news/all/rss.xml', homepageUrl: 'https://news.un.org/', tier: 1, category: 'world', region: 'global', isActive: false, notes: 'Responded 200 on 2026-12-10 but with 0 parseable items; re-check before activating.' },

  // ── India & Kerala ─────────────────────────────────────────────────────
  { slug: 'thehindu-national', name: 'The Hindu — National', publisher: 'The Hindu', kind: 'rss', feedUrl: 'https://www.thehindu.com/news/national/feeder/default.rss', homepageUrl: 'https://www.thehindu.com/news/national/', tier: 2, category: 'world', region: 'india', country: 'IN', interval: 15 },
  { slug: 'thehindu-kerala', name: 'The Hindu — Kerala', publisher: 'The Hindu', kind: 'rss', feedUrl: 'https://www.thehindu.com/news/national/kerala/feeder/default.rss', homepageUrl: 'https://www.thehindu.com/news/national/kerala/', tier: 2, category: 'world', region: 'kerala', country: 'IN', interval: 20 },
  { slug: 'thehindu-business', name: 'The Hindu — Business', publisher: 'The Hindu', kind: 'rss', feedUrl: 'https://www.thehindu.com/business/feeder/default.rss', homepageUrl: 'https://www.thehindu.com/business/', tier: 2, category: 'business', region: 'india', country: 'IN' },
  { slug: 'thehindu-technology', name: 'The Hindu — Technology', publisher: 'The Hindu', kind: 'rss', feedUrl: 'https://www.thehindu.com/sci-tech/technology/feeder/default.rss', homepageUrl: 'https://www.thehindu.com/sci-tech/technology/', tier: 2, category: 'technology', region: 'india', country: 'IN', interval: 60 },
  { slug: 'onmanorama-kerala', name: 'Onmanorama — Kerala', publisher: 'Onmanorama', kind: 'rss', feedUrl: 'https://www.onmanorama.com/news/kerala.feeds.onmrss.xml', homepageUrl: 'https://www.onmanorama.com/news/kerala.html', tier: 2, category: 'world', region: 'kerala', country: 'IN', interval: 20 },
  { slug: 'indianexpress-india', name: 'The Indian Express — India', publisher: 'The Indian Express', kind: 'rss', feedUrl: 'https://indianexpress.com/section/india/feed/', homepageUrl: 'https://indianexpress.com/section/india/', tier: 2, category: 'world', region: 'india', country: 'IN', interval: 20 },
  { slug: 'toi-top', name: 'Times of India — Top stories', publisher: 'The Times of India', kind: 'rss', feedUrl: 'https://timesofindia.indiatimes.com/rssfeedstopstories.cms', homepageUrl: 'https://timesofindia.indiatimes.com/', tier: 2, category: 'world', region: 'india', country: 'IN', interval: 20 },
  { slug: 'livemint', name: 'Mint — News', publisher: 'Mint', kind: 'rss', feedUrl: 'https://www.livemint.com/rss/news', homepageUrl: 'https://www.livemint.com/', tier: 2, category: 'business', region: 'india', country: 'IN' },
  { slug: 'et-tech', name: 'Economic Times — Tech', publisher: 'The Economic Times', kind: 'rss', feedUrl: 'https://economictimes.indiatimes.com/tech/rssfeeds/13357270.cms', homepageUrl: 'https://economictimes.indiatimes.com/tech', tier: 2, category: 'technology', region: 'india', country: 'IN' },
  { slug: 'inc42', name: 'Inc42', publisher: 'Inc42', kind: 'rss', feedUrl: 'https://inc42.com/feed/', homepageUrl: 'https://inc42.com/', tier: 2, category: 'startups', region: 'india', country: 'IN' },
  { slug: 'yourstory', name: 'YourStory', publisher: 'YourStory', kind: 'rss', feedUrl: 'https://yourstory.com/feed', homepageUrl: 'https://yourstory.com/', tier: 2, category: 'startups', region: 'india', country: 'IN' },
  { slug: 'pib', name: 'Press Information Bureau', publisher: 'Government of India (PIB)', kind: 'rss', feedUrl: 'https://pib.gov.in/RssMain.aspx?ModId=6&Lang=1&Regid=3', homepageUrl: 'https://pib.gov.in/', tier: 1, category: 'policy', region: 'india', country: 'IN', isActive: false, notes: 'Returned HTTP 403 to automated requests on 2026-12-10. Needs an alternative access method or permission.' },
  { slug: 'newindianexpress-kerala', name: 'The New Indian Express — Kerala', publisher: 'The New Indian Express', kind: 'rss', feedUrl: 'https://www.newindianexpress.com/States/Kerala/rssfeed/?id=178&getXmlFeed=true', homepageUrl: 'https://www.newindianexpress.com/states/kerala', tier: 2, category: 'world', region: 'kerala', country: 'IN', isActive: false, notes: 'Feed URL returned 404 on 2026-12-10; find the current feed URL.' },

  // ── Technology & AI ────────────────────────────────────────────────────
  { slug: 'techcrunch', name: 'TechCrunch', publisher: 'TechCrunch', kind: 'rss', feedUrl: 'https://techcrunch.com/feed/', homepageUrl: 'https://techcrunch.com/', tier: 2, category: 'technology', region: 'global', interval: 20 },
  { slug: 'techcrunch-startups', name: 'TechCrunch — Startups', publisher: 'TechCrunch', kind: 'rss', feedUrl: 'https://techcrunch.com/category/startups/feed/', homepageUrl: 'https://techcrunch.com/category/startups/', tier: 2, category: 'startups', region: 'global' },
  { slug: 'theverge', name: 'The Verge', publisher: 'The Verge', kind: 'rss', feedUrl: 'https://www.theverge.com/rss/index.xml', homepageUrl: 'https://www.theverge.com/', tier: 2, category: 'technology', region: 'global' },
  { slug: 'arstechnica', name: 'Ars Technica', publisher: 'Ars Technica', kind: 'rss', feedUrl: 'https://feeds.arstechnica.com/arstechnica/index', homepageUrl: 'https://arstechnica.com/', tier: 2, category: 'technology', region: 'global' },
  { slug: 'wired', name: 'WIRED', publisher: 'WIRED', kind: 'rss', feedUrl: 'https://www.wired.com/feed/rss', homepageUrl: 'https://www.wired.com/', tier: 2, category: 'technology', region: 'global', interval: 60 },
  { slug: 'mit-tech-review', name: 'MIT Technology Review', publisher: 'MIT Technology Review', kind: 'rss', feedUrl: 'https://www.technologyreview.com/feed/', homepageUrl: 'https://www.technologyreview.com/', tier: 2, category: 'technology', region: 'global', interval: 60 },
  { slug: 'theregister', name: 'The Register', publisher: 'The Register', kind: 'atom', feedUrl: 'https://www.theregister.com/headlines.atom', homepageUrl: 'https://www.theregister.com/', tier: 2, category: 'technology', region: 'global', isActive: false, notes: 'robots.txt is default-deny for unlisted crawlers and requires a content licence (checked 2026-12-10). Do not enable without a licence.' },
  { slug: 'bleepingcomputer', name: 'BleepingComputer', publisher: 'BleepingComputer', kind: 'rss', feedUrl: 'https://www.bleepingcomputer.com/feed/', homepageUrl: 'https://www.bleepingcomputer.com/', tier: 2, category: 'security', region: 'global' },
  { slug: 'cisa-advisories', name: 'CISA — Cybersecurity Advisories', publisher: 'CISA (US Government)', kind: 'rss', feedUrl: 'https://www.cisa.gov/cybersecurity-advisories/all.xml', homepageUrl: 'https://www.cisa.gov/news-events/cybersecurity-advisories', tier: 1, category: 'security', region: 'global', country: 'US', interval: 60 },
  { slug: 'openai-news', name: 'OpenAI — News', publisher: 'OpenAI', kind: 'rss', feedUrl: 'https://openai.com/news/rss.xml', homepageUrl: 'https://openai.com/news/', tier: 1, category: 'ai', region: 'global', interval: 60 },
  { slug: 'google-ai-blog', name: 'Google — AI blog', publisher: 'Google', kind: 'rss', feedUrl: 'https://blog.google/technology/ai/rss/', homepageUrl: 'https://blog.google/technology/ai/', tier: 1, category: 'ai', region: 'global', interval: 60 },
  { slug: 'huggingface-blog', name: 'Hugging Face — Blog', publisher: 'Hugging Face', kind: 'rss', feedUrl: 'https://huggingface.co/blog/feed.xml', homepageUrl: 'https://huggingface.co/blog', tier: 1, category: 'ai', region: 'global', interval: 120 },
  { slug: 'github-blog', name: 'GitHub — Blog', publisher: 'GitHub', kind: 'rss', feedUrl: 'https://github.blog/feed/', homepageUrl: 'https://github.blog/', tier: 1, category: 'technology', region: 'global', interval: 120 },
  { slug: 'github-changelog', name: 'GitHub — Changelog', publisher: 'GitHub', kind: 'rss', feedUrl: 'https://github.blog/changelog/feed/', homepageUrl: 'https://github.blog/changelog/', tier: 1, category: 'tools', region: 'global', interval: 120 },
  { slug: 'cloudflare-blog', name: 'Cloudflare — Blog', publisher: 'Cloudflare', kind: 'rss', feedUrl: 'https://blog.cloudflare.com/rss/', homepageUrl: 'https://blog.cloudflare.com/', tier: 1, category: 'technology', region: 'global', interval: 120 },
  { slug: 'vercel-blog', name: 'Vercel — Blog & changelog', publisher: 'Vercel', kind: 'atom', feedUrl: 'https://vercel.com/atom', homepageUrl: 'https://vercel.com/blog', tier: 1, category: 'tools', region: 'global', interval: 180 },
  { slug: 'supabase-blog', name: 'Supabase — Blog', publisher: 'Supabase', kind: 'rss', feedUrl: 'https://supabase.com/rss.xml', homepageUrl: 'https://supabase.com/blog', tier: 1, category: 'tools', region: 'global', interval: 180 },
  { slug: 'aws-news', name: 'AWS News Blog', publisher: 'Amazon Web Services', kind: 'rss', feedUrl: 'https://aws.amazon.com/blogs/aws/feed/', homepageUrl: 'https://aws.amazon.com/blogs/aws/', tier: 1, category: 'technology', region: 'global', interval: 120 },
  { slug: 'nvidia-blog', name: 'NVIDIA — Blog', publisher: 'NVIDIA', kind: 'rss', feedUrl: 'https://blogs.nvidia.com/feed/', homepageUrl: 'https://blogs.nvidia.com/', tier: 1, category: 'ai', region: 'global', interval: 120 },
  { slug: 'deepmind-blog', name: 'Google DeepMind — Blog', publisher: 'Google DeepMind', kind: 'rss', feedUrl: 'https://deepmind.google/blog/rss.xml', homepageUrl: 'https://deepmind.google/discover/blog/', tier: 1, category: 'ai', region: 'global', isActive: false, notes: 'Responded 200 on 2026-12-10 but with 0 parseable items; verify the feed format.' },

  // ── Startups & opportunities ──────────────────────────────────────────
  { slug: 'yc-blog', name: 'Y Combinator — Blog', publisher: 'Y Combinator', kind: 'rss', feedUrl: 'https://www.ycombinator.com/blog/rss/', homepageUrl: 'https://www.ycombinator.com/blog', tier: 1, category: 'startups', region: 'global', interval: 180 },
  { slug: 'grants-gov', name: 'Grants.gov — New opportunities', publisher: 'US Government', kind: 'rss', feedUrl: 'https://www.grants.gov/rss/GG_NewOppByAgency.xml', homepageUrl: 'https://www.grants.gov/', tier: 1, category: 'startups', region: 'global', country: 'US', isActive: false, notes: 'Returned an HTML page instead of RSS on 2026-12-10; use the Grants.gov API instead.' },

  // ── Discovery (APIs & community signal) ───────────────────────────────
  { slug: 'hackernews', name: 'Hacker News — Top stories', publisher: 'Hacker News (Y Combinator)', kind: 'api_hn', feedUrl: 'https://hacker-news.firebaseio.com/v0/topstories.json', homepageUrl: 'https://news.ycombinator.com/', tier: 3, category: 'technology', region: 'global', interval: 30, notes: 'Official Firebase API. Community signal; items scoring at least 150 points are ingested.' },
  { slug: 'producthunt', name: 'Product Hunt — Launches', publisher: 'Product Hunt', kind: 'atom', feedUrl: 'https://www.producthunt.com/feed', homepageUrl: 'https://www.producthunt.com/', tier: 3, category: 'tools', region: 'global', interval: 120, notes: 'Public feed used for discovery only (titles + links). API use needs a token; the API terms restrict commercial use.' },
  { slug: 'arxiv', name: 'arXiv — AI/ML/CL/CV/RO', publisher: 'arXiv (Cornell University)', kind: 'api_arxiv', feedUrl: 'https://export.arxiv.org/api/query', homepageUrl: 'https://arxiv.org/', tier: 1, category: 'research', region: 'global', interval: 360, attribution: 'Thank you to arXiv for use of its open access interoperability.', notes: 'API terms: at most 1 request every 3 seconds.' },
  { slug: 'hf-papers', name: 'Hugging Face — Daily Papers', publisher: 'Hugging Face', kind: 'api_hf_papers', feedUrl: 'https://huggingface.co/api/daily_papers', homepageUrl: 'https://huggingface.co/papers', tier: 3, category: 'research', region: 'global', interval: 360 },
  { slug: 'hf-models', name: 'Hugging Face — Trending models', publisher: 'Hugging Face', kind: 'api_hf_models', feedUrl: 'https://huggingface.co/api/models', homepageUrl: 'https://huggingface.co/models', tier: 3, category: 'ai', region: 'global', interval: 360 },
  { slug: 'github-new-repos', name: 'GitHub — Fast-rising new repositories', publisher: 'GitHub', kind: 'api_github', feedUrl: 'https://api.github.com/search/repositories', homepageUrl: 'https://github.com/', tier: 3, category: 'tools', region: 'global', interval: 360, notes: 'Search API without a token: 10 requests/min. Set GITHUB_TOKEN for 30/min.' },

  // ── Sports ─────────────────────────────────────────────────────────────
  { slug: 'bbc-sport', name: 'BBC Sport', publisher: 'BBC', kind: 'rss', feedUrl: 'https://feeds.bbci.co.uk/sport/rss.xml', homepageUrl: 'https://www.bbc.com/sport', tier: 2, category: 'sports', region: 'global', country: 'GB', interval: 20 },
  { slug: 'bbc-football', name: 'BBC Sport — Football', publisher: 'BBC', kind: 'rss', feedUrl: 'https://feeds.bbci.co.uk/sport/football/rss.xml', homepageUrl: 'https://www.bbc.com/sport/football', tier: 2, category: 'football', region: 'global', country: 'GB', interval: 20 },
  { slug: 'bbc-cricket', name: 'BBC Sport — Cricket', publisher: 'BBC', kind: 'rss', feedUrl: 'https://feeds.bbci.co.uk/sport/cricket/rss.xml', homepageUrl: 'https://www.bbc.com/sport/cricket', tier: 2, category: 'cricket', region: 'global', country: 'GB', interval: 30 },
  { slug: 'bbc-f1', name: 'BBC Sport — Formula 1', publisher: 'BBC', kind: 'rss', feedUrl: 'https://feeds.bbci.co.uk/sport/formula1/rss.xml', homepageUrl: 'https://www.bbc.com/sport/formula1', tier: 2, category: 'motorsport', region: 'global', country: 'GB', interval: 60 },
  { slug: 'bbc-tennis', name: 'BBC Sport — Tennis', publisher: 'BBC', kind: 'rss', feedUrl: 'https://feeds.bbci.co.uk/sport/tennis/rss.xml', homepageUrl: 'https://www.bbc.com/sport/tennis', tier: 2, category: 'tennis', region: 'global', country: 'GB', interval: 60 },
  { slug: 'bbc-athletics', name: 'BBC Sport — Athletics', publisher: 'BBC', kind: 'rss', feedUrl: 'https://feeds.bbci.co.uk/sport/athletics/rss.xml', homepageUrl: 'https://www.bbc.com/sport/athletics', tier: 2, category: 'more-sports', region: 'global', country: 'GB', interval: 120 },
  { slug: 'guardian-football', name: 'The Guardian — Football', publisher: 'The Guardian', kind: 'rss', feedUrl: 'https://www.theguardian.com/football/rss', homepageUrl: 'https://www.theguardian.com/football', tier: 2, category: 'football', region: 'global', country: 'GB', interval: 30 },
  { slug: 'guardian-sport', name: 'The Guardian — Sport', publisher: 'The Guardian', kind: 'rss', feedUrl: 'https://www.theguardian.com/uk/sport/rss', homepageUrl: 'https://www.theguardian.com/uk/sport', tier: 2, category: 'sports', region: 'global', country: 'GB', interval: 30 },
  { slug: 'espn-top', name: 'ESPN — Top headlines', publisher: 'ESPN', kind: 'rss', feedUrl: 'https://www.espn.com/espn/rss/news', homepageUrl: 'https://www.espn.com/', tier: 2, category: 'sports', region: 'global', country: 'US', interval: 30 },
  { slug: 'espn-soccer', name: 'ESPN — Soccer', publisher: 'ESPN', kind: 'rss', feedUrl: 'https://www.espn.com/espn/rss/soccer/news', homepageUrl: 'https://www.espn.com/soccer/', tier: 2, category: 'football', region: 'global', country: 'US', interval: 30 },
  { slug: 'espncricinfo', name: 'ESPNcricinfo — Stories', publisher: 'ESPNcricinfo', kind: 'rss', feedUrl: 'https://www.espncricinfo.com/rss/content/story/feeds/0.xml', homepageUrl: 'https://www.espncricinfo.com/', tier: 2, category: 'cricket', region: 'global', interval: 20 },
  { slug: 'thehindu-sport', name: 'The Hindu — Sport', publisher: 'The Hindu', kind: 'rss', feedUrl: 'https://www.thehindu.com/sport/feeder/default.rss', homepageUrl: 'https://www.thehindu.com/sport/', tier: 2, category: 'sports', region: 'india', country: 'IN', interval: 30 },
  { slug: 'thehindu-cricket', name: 'The Hindu — Cricket', publisher: 'The Hindu', kind: 'rss', feedUrl: 'https://www.thehindu.com/sport/cricket/feeder/default.rss', homepageUrl: 'https://www.thehindu.com/sport/cricket/', tier: 2, category: 'cricket', region: 'india', country: 'IN', interval: 30 },
  { slug: 'thehindu-football', name: 'The Hindu — Football', publisher: 'The Hindu', kind: 'rss', feedUrl: 'https://www.thehindu.com/sport/football/feeder/default.rss', homepageUrl: 'https://www.thehindu.com/sport/football/', tier: 2, category: 'football', region: 'india', country: 'IN', interval: 30 },
  { slug: 'sportstar', name: 'Sportstar', publisher: 'Sportstar (The Hindu Group)', kind: 'rss', feedUrl: 'https://sportstar.thehindu.com/feeder/default.rss', homepageUrl: 'https://sportstar.thehindu.com/', tier: 2, category: 'sports', region: 'india', country: 'IN', interval: 30 },
  { slug: 'autosport-f1', name: 'Autosport — F1', publisher: 'Autosport', kind: 'rss', feedUrl: 'https://www.autosport.com/rss/f1/news/', homepageUrl: 'https://www.autosport.com/f1/', tier: 2, category: 'motorsport', region: 'global', interval: 60 },

  // ── Licensed sports data providers (credentials required) ──────────────
  { slug: 'football-data', name: 'football-data.org — Fixtures, results & standings', publisher: 'football-data.org', kind: 'api_football_data', feedUrl: 'https://api.football-data.org/v4', homepageUrl: 'https://www.football-data.org/', tier: 1, category: 'football', region: 'global', interval: 60, isActive: false, attribution: 'Football data provided by the Football-Data.org API', notes: 'Requires FOOTBALL_DATA_API_KEY. Free tier: 12 competitions, delayed scores, about 10 requests/min. Confirm commercial terms with the provider.' },
  { slug: 'cricketdata', name: 'CricketData.org — Current matches', publisher: 'CricketData.org', kind: 'api_cricketdata', feedUrl: 'https://api.cricapi.com/v1', homepageUrl: 'https://cricketdata.org/', tier: 1, category: 'cricket', region: 'global', interval: 60, isActive: false, notes: 'Requires CRICKETDATA_API_KEY. Adapter is implemented but has not been tested against the live API.' },
];

// Indian outlets whose feeds mix world and Indian news: tag 'india' only on a content match.
const MIXED_SCOPE = new Set(['toi-top', 'livemint', 'et-tech', 'thehindu-business', 'thehindu-technology', 'thehindu-sport', 'thehindu-cricket', 'thehindu-football', 'sportstar']);

export function sourceDefaults(s) {
  return {
    interval: s.interval ?? DEFAULT_INTERVAL,
    isActive: s.isActive ?? true,
    language: s.language ?? 'en',
    country: s.country ?? null,
    attribution: s.attribution ?? null,
    notes: s.notes ?? null,
    regionScope: s.regionScope ?? (MIXED_SCOPE.has(s.slug) ? 'mixed' : 'section'),
  };
}
