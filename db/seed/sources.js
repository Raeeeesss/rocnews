/**
 * RocNews source registry (IT/tech only): the single source of truth for
 * ingestion sources. Every active feed below was fetched successfully with
 * RocNews's own fetcher (robots.txt honoured) and parsed on 2026-12-10 or
 * 2026-12-11, unless `isActive: false` (see `notes`).
 *
 * Tier model (see docs/research/02-source-directory.md):
 *   1 = official / primary (a company's own announcements, advisories, papers)
 *   2 = established news organisations & specialist publications
 *   3 = expert / community / aggregator signal
 *   4 = social / unverified (discovery only, never establishes facts)
 *
 * `category` is the default; lib/ingestion/classify.js refines each item
 * (a Verge story about a WhatsApp feature becomes `apps`).
 *
 * Usage note: RocNews stores headline, link, publication date and a short
 * publisher-provided snippet only. Full articles are never stored or reproduced.
 */

const DEFAULT_INTERVAL = 30;

/** @typedef {{slug:string,name:string,publisher:string,kind:string,feedUrl:string|null,homepageUrl:string,tier:1|2|3|4,category:string,region:'global'|'india',country?:string,language?:string,interval?:number,isActive?:boolean,notes?:string,attribution?:string,config?:object}} SourceSeed */

/** @type {SourceSeed[]} */
export const SOURCES = [
  // ── Official announcements (tier 1) ───────────────────────────────────
  { slug: 'anthropic-news', name: 'Anthropic — News', publisher: 'Anthropic', kind: 'sitemap', feedUrl: 'https://www.anthropic.com/sitemap.xml', homepageUrl: 'https://www.anthropic.com/news', tier: 1, category: 'ai', region: 'global', interval: 10, config: { include: ['/news/'], genericDescription: 'Anthropic is an AI safety and research company' }, notes: 'No RSS feed; new /news/ URLs are read from the sitemap (robots.txt allows all). Titles and dates come from each page’s metadata.' },
  { slug: 'openai-news', name: 'OpenAI — News', publisher: 'OpenAI', kind: 'rss', feedUrl: 'https://openai.com/news/rss.xml', homepageUrl: 'https://openai.com/news/', tier: 1, category: 'ai', region: 'global', interval: 10 },
  { slug: 'google-blog', name: 'Google — The Keyword', publisher: 'Google', kind: 'rss', feedUrl: 'https://blog.google/rss/', homepageUrl: 'https://blog.google/', tier: 1, category: 'apps', region: 'global', interval: 10 },
  { slug: 'google-ai-blog', name: 'Google — AI blog', publisher: 'Google', kind: 'rss', feedUrl: 'https://blog.google/technology/ai/rss/', homepageUrl: 'https://blog.google/technology/ai/', tier: 1, category: 'ai', region: 'global', interval: 15 },
  { slug: 'meta-newsroom', name: 'Meta — Newsroom', publisher: 'Meta', kind: 'rss', feedUrl: 'https://about.fb.com/feed/', homepageUrl: 'https://about.fb.com/news/', tier: 1, category: 'apps', region: 'global', interval: 10 },
  { slug: 'microsoft-blog', name: 'Microsoft — Official blog', publisher: 'Microsoft', kind: 'rss', feedUrl: 'https://blogs.microsoft.com/feed/', homepageUrl: 'https://blogs.microsoft.com/', tier: 1, category: 'industry', region: 'global', interval: 30 },
  { slug: 'apple-newsroom', name: 'Apple — Newsroom', publisher: 'Apple', kind: 'rss', feedUrl: 'https://www.apple.com/newsroom/rss-feed.rss', homepageUrl: 'https://www.apple.com/newsroom/', tier: 1, category: 'devices', region: 'global', interval: 15 },
  { slug: 'nvidia-blog', name: 'NVIDIA — Blog', publisher: 'NVIDIA', kind: 'rss', feedUrl: 'https://blogs.nvidia.com/feed/', homepageUrl: 'https://blogs.nvidia.com/', tier: 1, category: 'ai', region: 'global', interval: 60 },
  { slug: 'huggingface-blog', name: 'Hugging Face — Blog', publisher: 'Hugging Face', kind: 'rss', feedUrl: 'https://huggingface.co/blog/feed.xml', homepageUrl: 'https://huggingface.co/blog', tier: 1, category: 'ai', region: 'global', interval: 60 },
  { slug: 'aws-ml-blog', name: 'AWS — Machine Learning blog', publisher: 'Amazon Web Services', kind: 'rss', feedUrl: 'https://aws.amazon.com/blogs/machine-learning/feed/', homepageUrl: 'https://aws.amazon.com/blogs/machine-learning/', tier: 1, category: 'ai', region: 'global', interval: 120 },
  { slug: 'microsoft-research', name: 'Microsoft Research — Blog', publisher: 'Microsoft', kind: 'rss', feedUrl: 'https://www.microsoft.com/en-us/research/feed/', homepageUrl: 'https://www.microsoft.com/en-us/research/blog/', tier: 1, category: 'research', region: 'global', interval: 180 },
  { slug: 'deepmind-blog', name: 'Google DeepMind — Blog', publisher: 'Google DeepMind', kind: 'rss', feedUrl: 'https://deepmind.google/blog/rss.xml', homepageUrl: 'https://deepmind.google/discover/blog/', tier: 1, category: 'ai', region: 'global', isActive: false, notes: 'Responded 200 on 2026-12-10 but with 0 parseable items; verify the feed format.' },

  // ── Developer platforms & release notes (tier 1) ──────────────────────
  { slug: 'github-blog', name: 'GitHub — Blog', publisher: 'GitHub', kind: 'rss', feedUrl: 'https://github.blog/feed/', homepageUrl: 'https://github.blog/', tier: 1, category: 'developers', region: 'global', interval: 60 },
  { slug: 'github-changelog', name: 'GitHub — Changelog', publisher: 'GitHub', kind: 'rss', feedUrl: 'https://github.blog/changelog/feed/', homepageUrl: 'https://github.blog/changelog/', tier: 1, category: 'developers', region: 'global', interval: 30 },
  { slug: 'cloudflare-blog', name: 'Cloudflare — Blog', publisher: 'Cloudflare', kind: 'rss', feedUrl: 'https://blog.cloudflare.com/rss/', homepageUrl: 'https://blog.cloudflare.com/', tier: 1, category: 'developers', region: 'global', interval: 60 },
  { slug: 'aws-news', name: 'AWS News Blog', publisher: 'Amazon Web Services', kind: 'rss', feedUrl: 'https://aws.amazon.com/blogs/aws/feed/', homepageUrl: 'https://aws.amazon.com/blogs/aws/', tier: 1, category: 'developers', region: 'global', interval: 60 },
  { slug: 'google-cloud-blog', name: 'Google Cloud — Blog', publisher: 'Google', kind: 'rss', feedUrl: 'https://cloudblog.withgoogle.com/rss/', homepageUrl: 'https://cloud.google.com/blog', tier: 1, category: 'developers', region: 'global', interval: 60 },
  { slug: 'android-developers', name: 'Android Developers — Blog', publisher: 'Google', kind: 'rss', feedUrl: 'https://android-developers.googleblog.com/feeds/posts/default', homepageUrl: 'https://android-developers.googleblog.com/', tier: 1, category: 'developers', region: 'global', interval: 120 },
  { slug: 'apple-developer', name: 'Apple Developer — News', publisher: 'Apple', kind: 'rss', feedUrl: 'https://developer.apple.com/news/rss/news.rss', homepageUrl: 'https://developer.apple.com/news/', tier: 1, category: 'developers', region: 'global', interval: 120 },
  { slug: 'chrome-developers', name: 'Chrome for Developers — Blog', publisher: 'Google', kind: 'rss', feedUrl: 'https://developer.chrome.com/static/blog/feed.xml', homepageUrl: 'https://developer.chrome.com/blog', tier: 1, category: 'developers', region: 'global', interval: 360 },
  { slug: 'microsoft-devblogs', name: 'Microsoft — Developer blogs', publisher: 'Microsoft', kind: 'rss', feedUrl: 'https://devblogs.microsoft.com/feed/', homepageUrl: 'https://devblogs.microsoft.com/', tier: 1, category: 'developers', region: 'global', interval: 120 },
  { slug: 'meta-engineering', name: 'Meta — Engineering', publisher: 'Meta', kind: 'rss', feedUrl: 'https://engineering.fb.com/feed/', homepageUrl: 'https://engineering.fb.com/', tier: 1, category: 'developers', region: 'global', interval: 180 },
  { slug: 'vercel-blog', name: 'Vercel — Blog & changelog', publisher: 'Vercel', kind: 'atom', feedUrl: 'https://vercel.com/atom', homepageUrl: 'https://vercel.com/blog', tier: 1, category: 'developers', region: 'global', interval: 120 },
  { slug: 'supabase-blog', name: 'Supabase — Blog', publisher: 'Supabase', kind: 'rss', feedUrl: 'https://supabase.com/rss.xml', homepageUrl: 'https://supabase.com/blog', tier: 1, category: 'developers', region: 'global', interval: 180 },
  { slug: 'stripe-blog', name: 'Stripe — Blog', publisher: 'Stripe', kind: 'rss', feedUrl: 'https://stripe.com/blog/feed.rss', homepageUrl: 'https://stripe.com/blog', tier: 1, category: 'developers', region: 'global', interval: 180 },
  { slug: 'linear-changelog', name: 'Linear — Changelog', publisher: 'Linear', kind: 'rss', feedUrl: 'https://linear.app/rss/changelog.xml', homepageUrl: 'https://linear.app/changelog', tier: 1, category: 'tools', region: 'global', interval: 360 },
  { slug: 'notion-releases', name: 'Notion — Releases', publisher: 'Notion', kind: 'rss', feedUrl: 'https://www.notion.com/releases/rss.xml', homepageUrl: 'https://www.notion.com/releases', tier: 1, category: 'tools', region: 'global', interval: 360 },
  { slug: 'yc-blog', name: 'Y Combinator — Blog', publisher: 'Y Combinator', kind: 'rss', feedUrl: 'https://www.ycombinator.com/blog/rss/', homepageUrl: 'https://www.ycombinator.com/blog', tier: 1, category: 'startups', region: 'global', interval: 180 },

  // ── Security (tier 1 advisories, tier 2 reporting) ────────────────────
  { slug: 'cisa-advisories', name: 'CISA — Cybersecurity Advisories', publisher: 'CISA (US Government)', kind: 'rss', feedUrl: 'https://www.cisa.gov/cybersecurity-advisories/all.xml', homepageUrl: 'https://www.cisa.gov/news-events/cybersecurity-advisories', tier: 1, category: 'security', region: 'global', country: 'US', interval: 30 },
  { slug: 'project-zero', name: 'Google Project Zero', publisher: 'Google', kind: 'rss', feedUrl: 'https://googleprojectzero.blogspot.com/feeds/posts/default', homepageUrl: 'https://googleprojectzero.blogspot.com/', tier: 1, category: 'security', region: 'global', interval: 360 },
  { slug: 'bleepingcomputer', name: 'BleepingComputer', publisher: 'BleepingComputer', kind: 'rss', feedUrl: 'https://www.bleepingcomputer.com/feed/', homepageUrl: 'https://www.bleepingcomputer.com/', tier: 2, category: 'security', region: 'global', interval: 15 },
  { slug: 'thehackernews', name: 'The Hacker News', publisher: 'The Hacker News', kind: 'rss', feedUrl: 'https://feeds.feedburner.com/TheHackersNews', homepageUrl: 'https://thehackernews.com/', tier: 2, category: 'security', region: 'global', interval: 15 },
  { slug: 'securityweek', name: 'SecurityWeek', publisher: 'SecurityWeek', kind: 'rss', feedUrl: 'https://www.securityweek.com/feed/', homepageUrl: 'https://www.securityweek.com/', tier: 2, category: 'security', region: 'global', interval: 30 },
  { slug: 'therecord', name: 'The Record', publisher: 'Recorded Future News', kind: 'rss', feedUrl: 'https://therecord.media/feed', homepageUrl: 'https://therecord.media/', tier: 2, category: 'security', region: 'global', interval: 30 },
  { slug: 'krebsonsecurity', name: 'Krebs on Security', publisher: 'Brian Krebs', kind: 'rss', feedUrl: 'https://krebsonsecurity.com/feed/', homepageUrl: 'https://krebsonsecurity.com/', tier: 2, category: 'security', region: 'global', interval: 120 },

  // ── Tech news (tier 2) ────────────────────────────────────────────────
  { slug: 'techcrunch', name: 'TechCrunch', publisher: 'TechCrunch', kind: 'rss', feedUrl: 'https://techcrunch.com/feed/', homepageUrl: 'https://techcrunch.com/', tier: 2, category: 'industry', region: 'global', interval: 10 },
  { slug: 'theverge', name: 'The Verge', publisher: 'The Verge', kind: 'rss', feedUrl: 'https://www.theverge.com/rss/index.xml', homepageUrl: 'https://www.theverge.com/', tier: 2, category: 'industry', region: 'global', interval: 10 },
  { slug: 'engadget', name: 'Engadget', publisher: 'Engadget', kind: 'rss', feedUrl: 'https://www.engadget.com/rss.xml', homepageUrl: 'https://www.engadget.com/', tier: 2, category: 'devices', region: 'global', interval: 15 },
  { slug: 'arstechnica', name: 'Ars Technica', publisher: 'Ars Technica', kind: 'rss', feedUrl: 'https://feeds.arstechnica.com/arstechnica/index', homepageUrl: 'https://arstechnica.com/', tier: 2, category: 'industry', region: 'global', interval: 15 },
  { slug: 'wired', name: 'WIRED', publisher: 'WIRED', kind: 'rss', feedUrl: 'https://www.wired.com/feed/rss', homepageUrl: 'https://www.wired.com/', tier: 2, category: 'industry', region: 'global', interval: 60 },
  { slug: 'mit-tech-review', name: 'MIT Technology Review', publisher: 'MIT Technology Review', kind: 'rss', feedUrl: 'https://www.technologyreview.com/feed/', homepageUrl: 'https://www.technologyreview.com/', tier: 2, category: 'ai', region: 'global', interval: 60 },
  { slug: 'bbc-technology', name: 'BBC News — Technology', publisher: 'BBC', kind: 'rss', feedUrl: 'https://feeds.bbci.co.uk/news/technology/rss.xml', homepageUrl: 'https://www.bbc.com/news/technology', tier: 2, category: 'industry', region: 'global', country: 'GB', interval: 30 },
  { slug: 'guardian-technology', name: 'The Guardian — Technology', publisher: 'The Guardian', kind: 'rss', feedUrl: 'https://www.theguardian.com/uk/technology/rss', homepageUrl: 'https://www.theguardian.com/uk/technology', tier: 2, category: 'industry', region: 'global', country: 'GB', interval: 30 },
  { slug: 'restofworld', name: 'Rest of World', publisher: 'Rest of World', kind: 'rss', feedUrl: 'https://restofworld.org/feed/latest/', homepageUrl: 'https://restofworld.org/', tier: 2, category: 'industry', region: 'global', interval: 60 },
  { slug: 'zdnet', name: 'ZDNET', publisher: 'ZDNET', kind: 'rss', feedUrl: 'https://www.zdnet.com/news/rss.xml', homepageUrl: 'https://www.zdnet.com/', tier: 2, category: 'industry', region: 'global', interval: 30 },
  { slug: 'thenextweb', name: 'The Next Web', publisher: 'The Next Web', kind: 'rss', feedUrl: 'https://thenextweb.com/feed', homepageUrl: 'https://thenextweb.com/', tier: 2, category: 'industry', region: 'global', interval: 30 },
  { slug: 'siliconangle', name: 'SiliconANGLE', publisher: 'SiliconANGLE', kind: 'rss', feedUrl: 'https://siliconangle.com/feed/', homepageUrl: 'https://siliconangle.com/', tier: 2, category: 'industry', region: 'global', interval: 30 },
  { slug: '404media', name: '404 Media', publisher: '404 Media', kind: 'rss', feedUrl: 'https://www.404media.co/rss/', homepageUrl: 'https://www.404media.co/', tier: 2, category: 'industry', region: 'global', interval: 60 },
  { slug: 'platformer', name: 'Platformer', publisher: 'Platformer', kind: 'rss', feedUrl: 'https://www.platformer.news/rss/', homepageUrl: 'https://www.platformer.news/', tier: 2, category: 'apps', region: 'global', interval: 120 },
  { slug: 'infoq', name: 'InfoQ', publisher: 'InfoQ', kind: 'rss', feedUrl: 'https://feed.infoq.com/', homepageUrl: 'https://www.infoq.com/', tier: 2, category: 'developers', region: 'global', interval: 60 },
  { slug: 'thenewstack', name: 'The New Stack', publisher: 'The New Stack', kind: 'rss', feedUrl: 'https://thenewstack.io/feed/', homepageUrl: 'https://thenewstack.io/', tier: 2, category: 'developers', region: 'global', interval: 60 },
  { slug: 'theregister', name: 'The Register', publisher: 'The Register', kind: 'atom', feedUrl: 'https://www.theregister.com/headlines.atom', homepageUrl: 'https://www.theregister.com/', tier: 2, category: 'industry', region: 'global', isActive: false, notes: 'robots.txt is default-deny for unlisted crawlers and requires a content licence (checked 2026-12-10). Do not enable without a licence.' },

  // ── Apps, platforms & devices (tier 2) ────────────────────────────────
  { slug: 'wabetainfo', name: 'WABetaInfo', publisher: 'WABetaInfo', kind: 'rss', feedUrl: 'https://wabetainfo.com/feed/', homepageUrl: 'https://wabetainfo.com/', tier: 2, category: 'apps', region: 'global', interval: 10, notes: 'Tracks WhatsApp beta builds and feature rollouts, often days before official announcements.' },
  { slug: '9to5google', name: '9to5Google', publisher: '9to5Google', kind: 'rss', feedUrl: 'https://9to5google.com/feed/', homepageUrl: 'https://9to5google.com/', tier: 2, category: 'apps', region: 'global', interval: 15 },
  { slug: '9to5mac', name: '9to5Mac', publisher: '9to5Mac', kind: 'rss', feedUrl: 'https://9to5mac.com/feed/', homepageUrl: 'https://9to5mac.com/', tier: 2, category: 'devices', region: 'global', interval: 15 },
  { slug: 'macrumors', name: 'MacRumors', publisher: 'MacRumors', kind: 'rss', feedUrl: 'https://feeds.macrumors.com/MacRumors-All', homepageUrl: 'https://www.macrumors.com/', tier: 2, category: 'devices', region: 'global', interval: 15 },
  { slug: 'androidauthority', name: 'Android Authority', publisher: 'Android Authority', kind: 'rss', feedUrl: 'https://www.androidauthority.com/feed/', homepageUrl: 'https://www.androidauthority.com/', tier: 2, category: 'devices', region: 'global', interval: 15 },
  { slug: 'androidpolice', name: 'Android Police', publisher: 'Android Police', kind: 'rss', feedUrl: 'https://www.androidpolice.com/feed/', homepageUrl: 'https://www.androidpolice.com/', tier: 2, category: 'apps', region: 'global', interval: 15 },
  { slug: 'xda', name: 'XDA', publisher: 'XDA', kind: 'rss', feedUrl: 'https://www.xda-developers.com/feed/', homepageUrl: 'https://www.xda-developers.com/', tier: 2, category: 'apps', region: 'global', interval: 15 },
  { slug: 'tomshardware', name: 'Tom’s Hardware', publisher: 'Tom’s Hardware', kind: 'rss', feedUrl: 'https://www.tomshardware.com/feeds/all', homepageUrl: 'https://www.tomshardware.com/', tier: 2, category: 'devices', region: 'global', interval: 30 },

  // ── AI analysis & expert blogs (tier 3) ───────────────────────────────
  { slug: 'simonwillison', name: 'Simon Willison’s Weblog', publisher: 'Simon Willison', kind: 'atom', feedUrl: 'https://simonwillison.net/atom/everything/', homepageUrl: 'https://simonwillison.net/', tier: 3, category: 'ai', region: 'global', interval: 30 },
  { slug: 'latent-space', name: 'Latent Space', publisher: 'Latent Space', kind: 'rss', feedUrl: 'https://www.latent.space/feed', homepageUrl: 'https://www.latent.space/', tier: 3, category: 'ai', region: 'global', interval: 120 },
  { slug: 'import-ai', name: 'Import AI', publisher: 'Jack Clark', kind: 'rss', feedUrl: 'https://importai.substack.com/feed', homepageUrl: 'https://importai.substack.com/', tier: 3, category: 'ai', region: 'global', interval: 360 },
  { slug: 'techmeme', name: 'Techmeme', publisher: 'Techmeme', kind: 'rss', feedUrl: 'https://www.techmeme.com/feed.xml', homepageUrl: 'https://www.techmeme.com/', tier: 3, category: 'industry', region: 'global', interval: 15, notes: 'Aggregator: links point to the original publishers.' },

  // ── Startups (tier 2) ─────────────────────────────────────────────────
  { slug: 'techcrunch-startups', name: 'TechCrunch — Startups', publisher: 'TechCrunch', kind: 'rss', feedUrl: 'https://techcrunch.com/category/startups/feed/', homepageUrl: 'https://techcrunch.com/category/startups/', tier: 2, category: 'startups', region: 'global', interval: 15 },
  { slug: 'sifted', name: 'Sifted', publisher: 'Sifted', kind: 'rss', feedUrl: 'https://sifted.eu/feed', homepageUrl: 'https://sifted.eu/', tier: 2, category: 'startups', region: 'global', interval: 60 },

  // ── Launches, funding and AI products (tier 2): new companies and free offers ──
  { slug: 'techcrunch-ai', name: 'TechCrunch — AI', publisher: 'TechCrunch', kind: 'rss', feedUrl: 'https://techcrunch.com/category/artificial-intelligence/feed/', homepageUrl: 'https://techcrunch.com/category/artificial-intelligence/', tier: 2, category: 'ai', region: 'global', interval: 10 },
  { slug: 'techcrunch-venture', name: 'TechCrunch — Venture', publisher: 'TechCrunch', kind: 'rss', feedUrl: 'https://techcrunch.com/category/venture/feed/', homepageUrl: 'https://techcrunch.com/category/venture/', tier: 2, category: 'startups', region: 'global', interval: 15 },
  { slug: 'techcrunch-apps', name: 'TechCrunch — Apps', publisher: 'TechCrunch', kind: 'rss', feedUrl: 'https://techcrunch.com/category/apps/feed/', homepageUrl: 'https://techcrunch.com/category/apps/', tier: 2, category: 'apps', region: 'global', interval: 15 },
  { slug: 'theverge-ai', name: 'The Verge — AI', publisher: 'The Verge', kind: 'rss', feedUrl: 'https://www.theverge.com/rss/ai-artificial-intelligence/index.xml', homepageUrl: 'https://www.theverge.com/ai-artificial-intelligence', tier: 2, category: 'ai', region: 'global', interval: 15 },
  { slug: 'arstechnica-ai', name: 'Ars Technica — AI', publisher: 'Ars Technica', kind: 'rss', feedUrl: 'https://arstechnica.com/ai/feed/', homepageUrl: 'https://arstechnica.com/ai/', tier: 2, category: 'ai', region: 'global', interval: 15 },
  { slug: 'crunchbase-news', name: 'Crunchbase News', publisher: 'Crunchbase News', kind: 'rss', feedUrl: 'https://news.crunchbase.com/feed/', homepageUrl: 'https://news.crunchbase.com/', tier: 2, category: 'startups', region: 'global', interval: 30, notes: 'Funding rounds and new companies.' },
  { slug: 'the-information', name: 'The Information', publisher: 'The Information', kind: 'rss', feedUrl: 'https://www.theinformation.com/feed', homepageUrl: 'https://www.theinformation.com/', tier: 2, category: 'industry', region: 'global', interval: 30, notes: 'Subscription publication: headlines and feed summaries only.' },
  { slug: 'analytics-india-mag', name: 'Analytics India Magazine', publisher: 'Analytics India Magazine', kind: 'rss', feedUrl: 'https://analyticsindiamag.com/feed/', homepageUrl: 'https://analyticsindiamag.com/', tier: 2, category: 'ai', region: 'india', country: 'IN', interval: 30 },

  // ── India tech (tier 2) ───────────────────────────────────────────────
  { slug: 'inc42', name: 'Inc42', publisher: 'Inc42', kind: 'rss', feedUrl: 'https://inc42.com/feed/', homepageUrl: 'https://inc42.com/', tier: 2, category: 'startups', region: 'india', country: 'IN', interval: 15 },
  { slug: 'yourstory', name: 'YourStory', publisher: 'YourStory', kind: 'rss', feedUrl: 'https://yourstory.com/feed', homepageUrl: 'https://yourstory.com/', tier: 2, category: 'startups', region: 'india', country: 'IN', interval: 30 },
  { slug: 'et-tech', name: 'Economic Times — Tech', publisher: 'The Economic Times', kind: 'rss', feedUrl: 'https://economictimes.indiatimes.com/tech/rssfeeds/13357270.cms', homepageUrl: 'https://economictimes.indiatimes.com/tech', tier: 2, category: 'industry', region: 'india', country: 'IN', interval: 15 },
  { slug: 'livemint-tech', name: 'Mint — Technology', publisher: 'Mint', kind: 'rss', feedUrl: 'https://www.livemint.com/rss/technology', homepageUrl: 'https://www.livemint.com/technology', tier: 2, category: 'industry', region: 'india', country: 'IN', interval: 30 },
  { slug: 'thehindu-technology', name: 'The Hindu — Technology', publisher: 'The Hindu', kind: 'rss', feedUrl: 'https://www.thehindu.com/sci-tech/technology/feeder/default.rss', homepageUrl: 'https://www.thehindu.com/sci-tech/technology/', tier: 2, category: 'industry', region: 'india', country: 'IN', interval: 60 },

  // ── Community, launches & research signal (tier 1/3) ──────────────────
  { slug: 'hackernews', name: 'Hacker News — Top stories', publisher: 'Hacker News (Y Combinator)', kind: 'api_hn', feedUrl: 'https://hacker-news.firebaseio.com/v0/topstories.json', homepageUrl: 'https://news.ycombinator.com/', tier: 3, category: 'industry', region: 'global', interval: 15, config: { requireTechMatch: true }, notes: 'Official Firebase API. Community signal; items scoring at least 150 points are ingested; non-tech items are skipped.' },
  { slug: 'hackernews-show', name: 'Hacker News — Show HN', publisher: 'Hacker News (Y Combinator)', kind: 'api_hn', feedUrl: 'https://hacker-news.firebaseio.com/v0/showstories.json', homepageUrl: 'https://news.ycombinator.com/show', tier: 3, category: 'tools', region: 'global', interval: 15, config: { requireTechMatch: true, showMinPoints: 15 }, notes: 'Official Firebase API. New products people are launching (Show HN) and Y Combinator companies (Launch HN), once the community has upvoted them.' },
  { slug: 'producthunt', name: 'Product Hunt — Launches', publisher: 'Product Hunt', kind: 'atom', feedUrl: 'https://www.producthunt.com/feed', homepageUrl: 'https://www.producthunt.com/', tier: 3, category: 'tools', region: 'global', interval: 60, notes: 'Public feed used for discovery only (titles + links). API use needs a token; the API terms restrict commercial use.' },
  { slug: 'arxiv', name: 'arXiv — AI/ML/CL/CV/RO', publisher: 'arXiv (Cornell University)', kind: 'api_arxiv', feedUrl: 'https://export.arxiv.org/api/query', homepageUrl: 'https://arxiv.org/', tier: 1, category: 'research', region: 'global', interval: 360, attribution: 'Thank you to arXiv for use of its open access interoperability.', notes: 'API terms: at most 1 request every 3 seconds.' },
  { slug: 'hf-papers', name: 'Hugging Face — Daily Papers', publisher: 'Hugging Face', kind: 'api_hf_papers', feedUrl: 'https://huggingface.co/api/daily_papers', homepageUrl: 'https://huggingface.co/papers', tier: 3, category: 'research', region: 'global', interval: 360 },
  { slug: 'hf-models', name: 'Hugging Face — Trending models', publisher: 'Hugging Face', kind: 'api_hf_models', feedUrl: 'https://huggingface.co/api/models', homepageUrl: 'https://huggingface.co/models', tier: 3, category: 'ai', region: 'global', interval: 360 },
  { slug: 'github-new-repos', name: 'GitHub — Fast-rising new repositories', publisher: 'GitHub', kind: 'api_github', feedUrl: 'https://api.github.com/search/repositories', homepageUrl: 'https://github.com/', tier: 3, category: 'tools', region: 'global', interval: 360, notes: 'Search API without a token: 10 requests/min. Set GITHUB_TOKEN for 30/min.' },

  // ── Official YouTube channels: videos shown on the front page and next to their story ──
  // Read through the YouTube Data API (YOUTUBE_API_KEY): YouTube's robots.txt does not allow
  // its RSS video feeds to be fetched by bots. Channel ids checked 2026-12-12 against each
  // channel's own page and feed title. Skipped automatically when no key is set.
  { slug: 'yt-openai', name: 'OpenAI — YouTube', publisher: 'OpenAI', kind: 'youtube', feedUrl: 'https://www.youtube.com/channel/UCXZCJLdBC09xxGZ6gcdrc6A', homepageUrl: 'https://www.youtube.com/channel/UCXZCJLdBC09xxGZ6gcdrc6A', tier: 1, category: 'ai', region: 'global', interval: 10, config: { channelId: 'UCXZCJLdBC09xxGZ6gcdrc6A', channel: 'OpenAI' } },
  { slug: 'yt-anthropic', name: 'Anthropic — YouTube', publisher: 'Anthropic', kind: 'youtube', feedUrl: 'https://www.youtube.com/channel/UCrDwWp7EBBv4NwvScIpBDOA', homepageUrl: 'https://www.youtube.com/channel/UCrDwWp7EBBv4NwvScIpBDOA', tier: 1, category: 'ai', region: 'global', interval: 10, config: { channelId: 'UCrDwWp7EBBv4NwvScIpBDOA', channel: 'Anthropic' } },
  { slug: 'yt-google', name: 'Google — YouTube', publisher: 'Google', kind: 'youtube', feedUrl: 'https://www.youtube.com/channel/UCK8sQmJBp8GCxrOtXWBpyEA', homepageUrl: 'https://www.youtube.com/channel/UCK8sQmJBp8GCxrOtXWBpyEA', tier: 1, category: 'apps', region: 'global', interval: 10, config: { channelId: 'UCK8sQmJBp8GCxrOtXWBpyEA', channel: 'Google' } },
  { slug: 'yt-google-deepmind', name: 'Google DeepMind — YouTube', publisher: 'Google', kind: 'youtube', feedUrl: 'https://www.youtube.com/channel/UCP7jMXSY2xbc3KCAE0MHQ-A', homepageUrl: 'https://www.youtube.com/channel/UCP7jMXSY2xbc3KCAE0MHQ-A', tier: 1, category: 'ai', region: 'global', interval: 10, config: { channelId: 'UCP7jMXSY2xbc3KCAE0MHQ-A', channel: 'Google DeepMind' } },
  { slug: 'yt-google-developers', name: 'Google for Developers — YouTube', publisher: 'Google', kind: 'youtube', feedUrl: 'https://www.youtube.com/channel/UC_x5XG1OV2P6uZZ5FSM9Ttw', homepageUrl: 'https://www.youtube.com/channel/UC_x5XG1OV2P6uZZ5FSM9Ttw', tier: 1, category: 'developers', region: 'global', interval: 10, config: { channelId: 'UC_x5XG1OV2P6uZZ5FSM9Ttw', channel: 'Google for Developers' } },
  { slug: 'yt-android', name: 'Android — YouTube', publisher: 'Google', kind: 'youtube', feedUrl: 'https://www.youtube.com/channel/UC9M7-jzdU8CVrQo1JwmIdWA', homepageUrl: 'https://www.youtube.com/channel/UC9M7-jzdU8CVrQo1JwmIdWA', tier: 1, category: 'apps', region: 'global', interval: 10, config: { channelId: 'UC9M7-jzdU8CVrQo1JwmIdWA', channel: 'Android' } },
  { slug: 'yt-nvidia', name: 'NVIDIA — YouTube', publisher: 'NVIDIA', kind: 'youtube', feedUrl: 'https://www.youtube.com/channel/UCHuiy8bXnmK5nisYHUd1J5g', homepageUrl: 'https://www.youtube.com/channel/UCHuiy8bXnmK5nisYHUd1J5g', tier: 1, category: 'ai', region: 'global', interval: 10, config: { channelId: 'UCHuiy8bXnmK5nisYHUd1J5g', channel: 'NVIDIA' } },
  { slug: 'yt-microsoft', name: 'Microsoft — YouTube', publisher: 'Microsoft', kind: 'youtube', feedUrl: 'https://www.youtube.com/channel/UCFtEEv80fQVKkD4h1PF-Xqw', homepageUrl: 'https://www.youtube.com/channel/UCFtEEv80fQVKkD4h1PF-Xqw', tier: 1, category: 'industry', region: 'global', interval: 10, config: { channelId: 'UCFtEEv80fQVKkD4h1PF-Xqw', channel: 'Microsoft' } },
  { slug: 'yt-apple', name: 'Apple — YouTube', publisher: 'Apple', kind: 'youtube', feedUrl: 'https://www.youtube.com/channel/UCE_M8A5yxnLfW0KghEeajjw', homepageUrl: 'https://www.youtube.com/channel/UCE_M8A5yxnLfW0KghEeajjw', tier: 1, category: 'devices', region: 'global', interval: 10, config: { channelId: 'UCE_M8A5yxnLfW0KghEeajjw', channel: 'Apple' } },
  { slug: 'yt-meta', name: 'Meta — YouTube', publisher: 'Meta', kind: 'youtube', feedUrl: 'https://www.youtube.com/channel/UC04FyDIvYXNecpbG8gyOw4A', homepageUrl: 'https://www.youtube.com/channel/UC04FyDIvYXNecpbG8gyOw4A', tier: 1, category: 'apps', region: 'global', interval: 10, config: { channelId: 'UC04FyDIvYXNecpbG8gyOw4A', channel: 'Meta' } },
  { slug: 'yt-samsung', name: 'Samsung — YouTube', publisher: 'Samsung', kind: 'youtube', feedUrl: 'https://www.youtube.com/channel/UCWwgaK7x0_FR1goeSRazfsQ', homepageUrl: 'https://www.youtube.com/channel/UCWwgaK7x0_FR1goeSRazfsQ', tier: 1, category: 'devices', region: 'global', interval: 10, config: { channelId: 'UCWwgaK7x0_FR1goeSRazfsQ', channel: 'Samsung' } },
  { slug: 'yt-github', name: 'GitHub — YouTube', publisher: 'GitHub', kind: 'youtube', feedUrl: 'https://www.youtube.com/channel/UC7c3Kb6jYCRj4JOHHZTxKsQ', homepageUrl: 'https://www.youtube.com/channel/UC7c3Kb6jYCRj4JOHHZTxKsQ', tier: 1, category: 'developers', region: 'global', interval: 10, config: { channelId: 'UC7c3Kb6jYCRj4JOHHZTxKsQ', channel: 'GitHub' } },
  { slug: 'yt-hugging-face', name: 'Hugging Face — YouTube', publisher: 'Hugging Face', kind: 'youtube', feedUrl: 'https://www.youtube.com/channel/UCHlNU7kIZhRgSbhHvFoy72w', homepageUrl: 'https://www.youtube.com/channel/UCHlNU7kIZhRgSbhHvFoy72w', tier: 1, category: 'ai', region: 'global', interval: 10, config: { channelId: 'UCHlNU7kIZhRgSbhHvFoy72w', channel: 'Hugging Face' } },
  { slug: 'yt-cloudflare', name: 'Cloudflare — YouTube', publisher: 'Cloudflare', kind: 'youtube', feedUrl: 'https://www.youtube.com/channel/UCgv3xMy6kECn0boYP9d2o-g', homepageUrl: 'https://www.youtube.com/channel/UCgv3xMy6kECn0boYP9d2o-g', tier: 1, category: 'developers', region: 'global', interval: 10, config: { channelId: 'UCgv3xMy6kECn0boYP9d2o-g', channel: 'Cloudflare' } },
  { slug: 'yt-vercel', name: 'Vercel — YouTube', publisher: 'Vercel', kind: 'youtube', feedUrl: 'https://www.youtube.com/channel/UCLq8gNoee7oXM7MvTdjyQvA', homepageUrl: 'https://www.youtube.com/channel/UCLq8gNoee7oXM7MvTdjyQvA', tier: 1, category: 'developers', region: 'global', interval: 10, config: { channelId: 'UCLq8gNoee7oXM7MvTdjyQvA', channel: 'Vercel' } },
  { slug: 'yt-supabase', name: 'Supabase — YouTube', publisher: 'Supabase', kind: 'youtube', feedUrl: 'https://www.youtube.com/channel/UCNTVzV1InxHV-YR0fSajqPQ', homepageUrl: 'https://www.youtube.com/channel/UCNTVzV1InxHV-YR0fSajqPQ', tier: 1, category: 'developers', region: 'global', interval: 10, config: { channelId: 'UCNTVzV1InxHV-YR0fSajqPQ', channel: 'Supabase' } },
  { slug: 'yt-aws', name: 'Amazon Web Services — YouTube', publisher: 'Amazon Web Services', kind: 'youtube', feedUrl: 'https://www.youtube.com/channel/UCd6MoB9NC6uYN2grvUNT-Zg', homepageUrl: 'https://www.youtube.com/channel/UCd6MoB9NC6uYN2grvUNT-Zg', tier: 1, category: 'developers', region: 'global', interval: 10, config: { channelId: 'UCd6MoB9NC6uYN2grvUNT-Zg', channel: 'Amazon Web Services' } },
  { slug: 'yt-techcrunch', name: 'TechCrunch — YouTube', publisher: 'TechCrunch', kind: 'youtube', feedUrl: 'https://www.youtube.com/channel/UCCjyq_K1Xwfg8Lndy7lKMpA', homepageUrl: 'https://www.youtube.com/channel/UCCjyq_K1Xwfg8Lndy7lKMpA', tier: 2, category: 'industry', region: 'global', interval: 10, config: { channelId: 'UCCjyq_K1Xwfg8Lndy7lKMpA', channel: 'TechCrunch' } },
  { slug: 'yt-theverge', name: 'The Verge — YouTube', publisher: 'The Verge', kind: 'youtube', feedUrl: 'https://www.youtube.com/channel/UCddiUEpeqJcYeBxX1IVBKvQ', homepageUrl: 'https://www.youtube.com/channel/UCddiUEpeqJcYeBxX1IVBKvQ', tier: 2, category: 'devices', region: 'global', interval: 10, config: { channelId: 'UCddiUEpeqJcYeBxX1IVBKvQ', channel: 'The Verge' } },
  { slug: 'yt-wired', name: 'WIRED — YouTube', publisher: 'WIRED', kind: 'youtube', feedUrl: 'https://www.youtube.com/channel/UCftwRNsjfRo08xYE31tkiyw', homepageUrl: 'https://www.youtube.com/channel/UCftwRNsjfRo08xYE31tkiyw', tier: 2, category: 'industry', region: 'global', interval: 10, config: { channelId: 'UCftwRNsjfRo08xYE31tkiyw', channel: 'WIRED' } },
  { slug: 'yt-engadget', name: 'Engadget — YouTube', publisher: 'Engadget', kind: 'youtube', feedUrl: 'https://www.youtube.com/channel/UC-6OW5aJYBFM33zXQlBKPNA', homepageUrl: 'https://www.youtube.com/channel/UC-6OW5aJYBFM33zXQlBKPNA', tier: 2, category: 'devices', region: 'global', interval: 10, config: { channelId: 'UC-6OW5aJYBFM33zXQlBKPNA', channel: 'Engadget' } },
];

// Indian outlets whose feeds mix world and Indian news: tag 'india' only on a content match.
const MIXED_SCOPE = new Set(['et-tech', 'livemint-tech', 'thehindu-technology', 'analytics-india-mag']);

export function sourceDefaults(s) {
  return {
    interval: s.interval ?? DEFAULT_INTERVAL,
    isActive: s.isActive ?? true,
    language: s.language ?? 'en',
    country: s.country ?? null,
    attribution: s.attribution ?? null,
    notes: s.notes ?? null,
    regionScope: s.regionScope ?? (MIXED_SCOPE.has(s.slug) ? 'mixed' : 'section'),
    config: s.config ?? {},
  };
}
