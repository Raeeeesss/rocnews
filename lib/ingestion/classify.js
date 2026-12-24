/**
 * Rule-based classification for an IT/tech-only feed: category refinement,
 * region, editorial signals (actionable offers, early access, launches…),
 * product maturity, and filters for off-topic and shopping noise.
 * Deterministic and explainable; AI enrichment can refine later but never
 * replaces evidence.
 */

const re = (s, flags = 'i') => new RegExp(s, flags);

export const CATEGORY_SLUGS = ['ai', 'developers', 'apps', 'devices', 'security', 'startups', 'tools', 'research', 'industry', 'markets'];

// How a share or a price moved, for market headlines ("Nvidia shares fall", "stock climbing").
const MOVE = String.raw`(rose|rise|rises|rising|fell|fall|falls|falling|jump|jumps|jumped|jumping|drop|drops|dropped|dropping|slump|slumps|slumped|surge|surges|surged|surging|soar|soars|soared|soaring|tumble|tumbles|tumbled|tumbling|climb|climbs|climbed|climbing|gain|gains|gained|sink|sinks|sank|sinking|plunge|plunges|plunged|plunging|rally|rallies|rallied|slide|slides|slid|sliding|zoom|zooms|zoomed|crash|crashes|crashed|hit record)`;

const RULES = {
  security: re(String.raw`\b(ransomware|vulnerabilit(y|ies)|CVE-\d{4}-\d+|zero[- ]days?|malware|spyware|infostealer|phishing|data breach|breached|hack(ed|ers?|ing)|cyber ?attacks?|cybersecurity|exploit(ed|s)?|backdoor|botnet|DDoS|patch(es|ed)? (Tuesday|for)|security (flaw|update|advisory|bug)|leaked (data|credentials)|threat actors?)\b`),
  ai: new RegExp(String.raw`\b(AI|A\.I\.|artificial intelligence|LLMs?|large language models?|chatbots?|ChatGPT|Claude|Gemini|OpenAI|Anthropic|DeepMind|machine learning|neural (net|network)s?|generative|GPT-?\d|Copilot|agentic|AI agents?|Llama|Mistral|DeepSeek|Qwen|Grok|Hugging Face|transformer model|foundation models?|text-to-(image|video|speech)|diffusion model|Sora|Midjourney|Perplexity)\b`),
  // Product and brand names are case-sensitive ("Signal" the app, not "a signal"); generic words are not.
  apps: [
    new RegExp(String.raw`\b(WhatsApp|Instagram|Threads app|Telegram|Signal app|Messenger|Gmail|Google (Maps|Photos|Drive|Docs|Meet|Messages|Play|Search|Wallet|Keep|Calendar|TV|Home)|YouTube|Spotify|TikTok|Snapchat|Reddit|Discord|LinkedIn|Chrome|Firefox|Safari|Microsoft Edge|Windows 1[0-2]|Windows Insider|iOS \d+|iPadOS|macOS|watchOS|visionOS|tvOS|Android \d+|Android (beta|update|feature)s?|One UI|HyperOS|OxygenOS|Play Store|App Store|Feature Drop|Wear OS|ChromeOS|UPI)\b`),
  ],
  devices: [
    new RegExp(String.raw`\b(iPhones?|iPads?|MacBooks?|Mac (mini|Studio|Pro)|iMac|Apple Watch|AirPods|Vision Pro|Galaxy (S|Z|A|Tab|Watch|Buds|Ring)\s?\w*|Pixel \d+\w*|Pixel (Watch|Buds|Tablet|Fold)|OnePlus|Xiaomi|Redmi|Realme|Oppo|Vivo|Nothing Phone|Motorola|GPUs?|CPUs?|Snapdragon|Exynos|Tensor G\d|M\d (Pro|Max|Ultra)|RTX \d+|Radeon|Ryzen|Core Ultra|PlayStation|Xbox|Nintendo Switch|Steam Deck)\b`),
    re(String.raw`\b(smartphones?|laptops?|tablets?|smartwatch(es)?|wearables?|earbuds|headphones|smart glasses|processors?|chipsets?|semiconductors?|foldables?)\b`),
  ],
  developers: [
    new RegExp(String.raw`\b(APIs?|SDKs?|GitHub|GitLab|npm|PyPI|Python|JavaScript|TypeScript|Rust|Golang|Go \d\.\d+|Java|Kotlin|Swift \d|React|Next\.js|Node\.js|Deno|Kubernetes|Docker|Postgres(QL)?|MySQL|SQLite|DevOps|CI/CD|Terraform|WebAssembly|Wasm|Linux kernel|VS Code|IDE|CLI)\b`),
    re(String.raw`\b(frameworks?|librar(y|ies)|open[- ]source|databases?|serverless|compilers?|programming|developers?|release notes|changelog)\b`),
  ],
  startups: re(String.raw`\b(start-?ups?|founders?|seed (round|funding)|pre-seed|series [a-e]\b|raises? (\$|₹|€|£|rs\.?|usd|inr)|raised (\$|₹|€|£)|funding round|venture capital|VC (firm|fund)|accelerators?|incubators?|unicorns?|angel investors?|Y Combinator|YC [WSFX]\d{2})\b`),
  research: re(String.raw`\b(study (finds|shows|suggests)|researchers?|paper|arXiv|benchmark(s|ed)?|peer[- ]reviewed|preprint|lab (results|study))\b`),
  industry: re(String.raw`\b(layoffs?|job cuts|acquisition|acquires?|merger|earnings|revenue|profit|IPO|valuation|antitrust|lawsuit|sued|fine[sd]?|regulat(or|ors|ion|ions)|FTC|DOJ|European Commission|CMA|CEO|stock|shares)\b`),
  funding: re(String.raw`\b(raises?|raised|funding round|series [a-e]|seed round|valuation)\b`),
  // Markets and trading: tech stocks, earnings, listings and crypto prices.
  markets: re(String.raw`\b(stocks|stock (market|markets|price|prices|exchange|split|buyback|${MOVE.slice(1, -1)})|(shares|share price) ${MOVE}|market (cap|capitali[sz]ation|value)|m-?cap|equities|Nasdaq|S&P 500|Dow Jones|NYSE|Sensex|Nifty|Wall Street(?! Journal)|IPOs?|listing (gains|day)|earnings|quarterly (results|revenue|profit|loss)|Q[1-4] (results|earnings|revenue|profit|loss)|(revenue|sales|profit) (forecast|guidance)|(above|below|beats?|beat|miss(es|ed)?|tops?|topped) (estimates|expectations|forecasts)|bitcoin|BTC|ethereum|ether|solana|XRP|crypto(currency|currencies)? (market|markets|prices?|exchange|exchanges|ETFs?|traders?)|stablecoins?|tokens? (price|sale|unlock)|ETFs?|bull market|bear market|sell-?off|traders?|trading (volume|session|day|halt))\b`),
};

// Shopping and deal posts are not news for this audience.
const NOISE = re(String.raw`(^(the )?(\d{1,3} )?best .{0,60}\b(deals?|gifts?|to buy)\b|\bdeals?:|\b\d{1,2}% off\b|(\$|₹|£|€)\s?\d[\d,]*(\.\d+)? off\b|\b(is|are|drops?|falls?) (down )?to (just |only )?(\$|₹|£|€)\d|\bsave (\$|₹|£|€)\d|\b(lowest|all-time low|record low|best) price\b|\bgift guide\b|\bcoupons?\b|\b(promo|discount|coupon) codes?\b|\bprime day\b|\bblack friday\b|\bcyber monday\b|\bliquidation sale\b|\b(combined )?savings on\b|\bdiscounts? on\b|\bsponsored\b|\bair fryers?\b|\bfirst-time buyer\b)`);

// Never technology news, whatever else the headline says (the owner's example: LPG prices in a tech feed).
const NEVER_TECH = re(String.raw`\b(LPG|CNG|petrol|diesel|fuel (price|prices|rates?)|gold (price|prices|rates?|reserves?|purchases?|loans?)|silver (price|prices|rates?)|cricket|IPL|horoscopes?|astrology|zodiac|recipes?|Bollywood|box office|bank holidays?|pensions?|pensioners|EPFO?|DA hike|Pay Commission|FD rates|fixed deposits?|mutual funds?|quiz)\b`);
// Usually not technology news: kept only when the headline is clearly about tech (AI, security, devices, apps, code).
const MOSTLY_NOT_TECH = re(String.raw`\b(elections?|weather|monsoon|cyclone|floods?|football|Premier League|FIFA|Olympics|toys?|fitness|fashion|apparel|textiles?|jewell?ery|restaurants?|hotels?|airfares?|train tickets?|railways?|real estate|property prices|insurance|home loans?|car loans?|wedding|temple|(tax|GST) (demand|notice|penalty)s?|trade (truce|talks))\b`);

const KERALA = re(String.raw`\b(Kerala|Keralite|Kochi|Cochin|Thiruvananthapuram|Trivandrum|Kozhikode|Calicut|Malayalam|Malayali|KSUM|Technopark|Infopark)\b`);
const INDIA = re(String.raw`\b(India|Indian|Indians|New Delhi|Delhi|Mumbai|Bengaluru|Bangalore|Chennai|Hyderabad|Kolkata|Pune|Ahmedabad|RBI|SEBI|MeitY|ISRO|rupee|UPI|NPCI|Jio|Airtel|Flipkart|Paytm|Zomato|Swiggy|Infosys|TCS|Wipro|DPIIT|Startup India|IndiaAI|DPDP)\b|₹`);

const SIGNALS = {
  // Things a reader can act on.
  opportunity: re(String.raw`\b(applications? (are |is )?(now )?open|apply (now|by|before|today)|call for (applications|proposals|startups)|last date (to|for)|grants? (of|worth|up to|for startups)|accelerator (programme|program|cohort)|incubation programme|cohort|fellowships?|hackathons?|startup programme|startup program|for startups|bug bounty)\b`),
  credits: re(String.raw`\b(free credits|startup credits|cloud credits|API credits|(\$|₹)\d[\d,.]*\s?(k|K|M)? (in )?(free )?credits|credits for (startups|developers|students))\b`),
  free: re(String.raw`\b(free (for|to|tier|access|trial|plan|upgrade|of charge|for a year|for \d+ (months|years))|for free|at no (extra )?cost|now free|no longer (paid|charges?))\b`),
  early_access: re(String.raw`\b(early access|waitlist|wait list|invite[- ]only|beta testers|limited preview|private preview|rolling out to (some|select|a few|beta)|select users|testers|testing (a )?new|spotted (in|testing)|hidden feature|upcoming feature|in development)\b`),
  beta: re(String.raw`\b(beta|preview build|canary|dev channel|insider (build|preview)|developer preview|release candidate)\b`),
  rollout: re(String.raw`\b(rolling out|rolls out|now available|available (today|now|in India)|generally available|general availability|launche[sd] in India|arrives? (in|on)|expands? to)\b`),
  pricing: re(String.raw`\b(price (cut|hike|increase|drop)s?|pricing (change|update)s?|raises prices|lowers prices|cheaper|more expensive|subscription price|now costs)\b`),
  deadline: re(String.raw`\b(deadline|last date|closes on|apply by|ends (on|soon)|before \d{1,2} (jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec))`),
  launch: re(String.raw`\b(launch(es|ed)?|unveil(s|ed)?|introduc(es|ed|ing)|releas(es|ed)|debuts?|announc(es|ed))\b`),
  funding: RULES.funding,
  breaking: re(String.raw`\b(breaking|live updates?|live:|just in|developing story)\b`),
  rumour: re(String.raw`\b(reportedly|rumou?rs?|rumou?red|sources say|according to (people|sources)|in talks|leaked|leaks|unconfirmed|tipped to|could launch)\b`),
};

// A deadline is only something a reader can act on when there is something to apply for or
// claim: "trade truce deadline extended" or a court's deadline is not.
const CAN_APPLY = re(String.raw`\b(apply|applying|applications?|applicants?|registrations?|register|sign[- ]?ups?|submissions?|submit|entries|cohort|accelerator|incubat(or|ion)|fellowships?|hackathons?|scholarships?|startup (programme|program|challenge)|call for (proposals|startups|papers)|credits|waitlist|early access|early[- ]bird|free (trial|tier|plan|access|upgrade)|bug bounty|grants? (for|of|programme|program))\b`);
const POLICY = re(String.raw`\b(truce|tariffs?|sanctions?|trade (deal|talks|war)|treaty|ceasefire|export (controls?|curbs?|restrictions?)|lawmakers|parliament|Congress|Senate|court|judge|lawsuit|antitrust)\b`);

// News that places were already given out ("clears 23 projects under second cohort") is not
// an invitation to apply, unless it says that applications are open.
const GIVEN_OUT = re(String.raw`\b(clears?|cleared|selects|selected|picks|picked|shortlist(s|ed)|winners?|graduat(es|ed)|awards|awarded|approves|approved)\b`);
const INVITES = re(String.raw`\b(applications? (are |is )?(now )?open|apply (now|by|before|today)|call for (applications|proposals|startups))\b`);

// The last day to order a present in time is a shop's date, not an offer.
const SHIPPING = re(String.raw`\b(shipping|delivery|(holiday|christmas|gift) order(ing)?) (deadlines?|cut[- ]?offs?|dates?)\b`);

/** Whether a headline is about diplomacy, courts, shipping dates or places already given out: never "Apply now" or "Deadline". */
export function notAnOffer(title, text = title) {
  return POLICY.test(title) || SHIPPING.test(title) || (GIVEN_OUT.test(title) && !INVITES.test(text));
}

/** Signals that make an item worth an instant alert ("act now"). */
export const ACTIONABLE_SIGNALS = ['opportunity', 'credits', 'free', 'early_access', 'deadline'];

const MATURITY = [
  ['rumoured', re(String.raw`\b(rumou?red|leak(ed|s)?|reportedly (working on|developing|testing))\b`)],
  ['private_preview', re(String.raw`\b(private preview|invite[- ]only|waitlist|early access)\b`)],
  ['public_preview', re(String.raw`\b(public preview|in preview|preview release|developer preview|research preview)\b`)],
  ['beta', re(String.raw`\b(beta)\b`)],
  ['experimental', re(String.raw`\b(experimental|prototype|research project)\b`)],
  ['available', re(String.raw`\b(generally available|general availability|now available|available (today|now)|rolls? out to (all|everyone)|GA\b)\b`)],
  ['announced', re(String.raw`\b(announc(es|ed)|unveil(s|ed)|coming soon|will launch|plans to launch)\b`)],
];

const BROAD_BASES = new Set(['industry', 'tools', 'startups', 'devices', 'apps']);

// Words that make a headline technology news, beyond the section rules above. Plain
// words like "users", "online" or "digital" are left out: they also describe bank,
// fuel and shopping stories.
const TECH = re(String.raw`\b(tech|technolog(y|ies|ical)|software|hardware|internet|cloud|data ?cent(er|re)s?|chips?|chipmakers?|semiconductors?|computers?|computing|supercomputers?|quantum|robots?|robotics?|humanoids?|autonomous|self-driving|driverless|robotaxis?|electric vehicles?|EVs?|satellites?|SpaceX|Starlink|rockets?|telecoms?|telcos?|5G|6G|broadband|fibre|fiber|wi-?fi|bluetooth|apps?|fintech|edtech|healthtech|insurtech|proptech|deeptech|SaaS|IT (services|sector|firms?|companies|stocks?|outsourcing)|GCCs?|cyber\w*|crypto\w*|bitcoin|blockchain|stablecoins?|web3|virtual reality|augmented reality|VR|headsets?|gadgets?|devices?|e-?readers?|algorithms?|deepfakes?|social media|DNS|VPNs?|servers?|websites?|browsers?|passwords?|outages?|digital (payments?|rupee|euro|ID|identity|public infrastructure|services)|UPI|QR codes?)\b`);
// Technology companies and people, case-sensitive ("Arm" the chip designer, not an "investment arm").
const TECH_BRANDS = new RegExp(String.raw`\b(Meta|Google|Alphabet|Apple|Microsoft|AWS|Amazon Web Services|Nvidia|NVIDIA|Samsung|Intel|AMD|Arm|Qualcomm|TSMC|Huawei|Xiaomi|ByteDance|Tencent|Alibaba|Baidu|Cloudflare|Oracle|IBM|Salesforce|Adobe|SAP|Dell|HP|Lenovo|Sony|Foxconn|ASML|Micron|SK Hynix|Broadcom|Palantir|Zuckerberg|Altman|Nadella|Pichai|Jensen Huang|Amodei|Kindle|Rivian|Waymo|ISRO|Infosys|TCS|Wipro|HCLTech|Tech Mahindra|Jio|Airtel|Razorpay|PhonePe|Paytm)\b`);

/**
 * Outlets whose technology feeds also carry general or business news (royal family,
 * protests, trade, fuel prices, toy makers raising money): their items must read as
 * technology news to be kept. A source can ask for the same in its config
 * (requireTechMatch), as Hacker News and the general world outlets do.
 */
export const TECH_CHECK_FEEDS = new Set([
  'theverge', 'wired', 'bbc-technology', 'guardian-technology', 'restofworld', '404media',
  'et-tech', 'livemint-tech', 'thehindu-technology', 'yourstory', 'inc42', 'analytics-india-mag',
  'crunchbase-news',
]);

const testRule = (rule, text) => (Array.isArray(rule) ? rule.some((r) => r.test(text)) : rule.test(text));
// Headline rules that are technology on their own. Startup and research words are not
// (a toy maker raising money, researchers studying sleep), nor "developers" (property).
const CLEAR_TECH = ['security', 'ai', 'apps', 'devices'];
const CODE = RULES.developers[0];

/** Whether an item reads as technology news: its headline, or AI/security/code words in its summary. */
export function isTechNews(title, summary = '') {
  if (NEVER_TECH.test(title)) return false;
  if (CLEAR_TECH.some((n) => testRule(RULES[n], title)) || CODE.test(title) || /^(Show|Launch|Ask) HN\b/.test(title)) return true;
  if (MOSTLY_NOT_TECH.test(title)) return false;
  return TECH.test(title) || TECH_BRANDS.test(title)
    || testRule(RULES.ai, summary) || CODE.test(summary) || testRule(RULES.security, summary);
}

// Places outside the US, the UK and India: stories about them go to the World section.
const WORLD = new RegExp(String.raw`\b(China|Chinese|Beijing|Shanghai|Shenzhen|Hong Kong|Taiwan|Taiwanese|Japan|Japanese|Tokyo|Korea|Korean|Koreans|Seoul|Singapore|Indonesia|Indonesian|Jakarta|Malaysia|Vietnam|Vietnamese|Thailand|Philippines|Pakistan|Bangladesh|Sri Lanka|Nepal|Australia|Australian|New Zealand|Europe|European|EU|Brussels|Germany|German|Berlin|France|French|Paris|Netherlands|Dutch|Sweden|Swedish|Norway|Norwegian|Finland|Finnish|Denmark|Danish|Spain|Spanish|Italy|Italian|Poland|Polish|Ireland|Irish|Switzerland|Swiss|Estonia|Russia|Russian|Ukraine|Ukrainian|Turkey|Turkish|Israel|Israeli|Saudi|UAE|Emirati|Dubai|Abu Dhabi|Qatar|Egypt|Egyptian|Africa|African|Nigeria|Nigerian|Kenya|Kenyan|South Africa|Ghana|Rwanda|Brazil|Brazilian|Mexico|Mexican|Argentina|Chile|Colombia|Latin America|Canada|Canadian)\b`);
const HOME_COUNTRIES = new Set(['US', 'GB', 'IN']);

/**
 * @param {{title:string, summary?:string}} item
 * @param {{default_category:string, region:string, tier:number, region_scope?:string, config?:object}} source
 * @returns {{category:string, regions:string[], signals:string[], maturity:string|null, reasons:string[], skip?:string}}
 */
export function classify(item, source) {
  const title = item.title || '';
  const summary = item.summary || '';
  const both = `${title} ${summary}`;
  const base = CATEGORY_SLUGS.includes(source.default_category) ? source.default_category : 'industry';
  const reasons = [];

  if (NOISE.test(title)) return { category: base, regions: [], signals: [], maturity: null, reasons: ['noise:shopping'], skip: 'noise' };

  const test = (rule, text) => (Array.isArray(rule) ? rule.some((r) => r.test(text)) : rule.test(text));
  const hit = (name) => test(RULES[name], title);
  let category = base;
  if (hit('security')) category = 'security';
  else if (base === 'ai' || base === 'research' || base === 'developers' || base === 'markets') category = base;
  else if (BROAD_BASES.has(base)) {
    if (hit('markets') && !(base === 'startups' && hit('funding'))) category = 'markets';
    else if (hit('ai')) category = 'ai';
    else if (base === 'startups' && (hit('startups') || hit('funding'))) category = 'startups';
    else if (hit('apps')) category = 'apps';
    else if (hit('devices')) category = 'devices';
    else if (base !== 'apps' && base !== 'devices' && hit('developers')) category = 'developers';
    else if (hit('startups') && hit('funding')) category = 'startups';
  }
  if (category !== base) reasons.push(`category:${base}->${category}`);

  // Mixed feeds (Hacker News, general news outlets) carry politics, royals and music too: keep tech only.
  if (source.config?.requireTechMatch || TECH_CHECK_FEEDS.has(source.slug)) {
    if (!isTechNews(title, summary)) return { category, regions: [], signals: [], maturity: null, reasons: [...reasons, 'off_topic'], skip: 'off_topic' };
    if (/^(Show|Launch) HN\b/.test(title) && category === base) category = 'tools';
  }

  // Region: 'section' feeds carry their region on every item; 'mixed' feeds only on a match.
  const mixed = source.region_scope === 'mixed' && source.region !== 'global';
  const regions = new Set(mixed ? [] : [source.region === 'kerala' ? 'india' : source.region]);
  if (KERALA.test(both) || INDIA.test(title) || (source.region !== 'global' && INDIA.test(both))) regions.add('india');
  if (mixed && !regions.size) { regions.add('global'); reasons.push('region:mixed-source-no-local-match'); }
  if (regions.size > 1 && source.region === 'global') regions.add('global');
  // World: news from outlets outside the US, the UK and India, or about places there.
  if (WORLD.test(title) || (source.country && !HOME_COUNTRIES.has(source.country))) regions.add('world');

  // Signals: offers and deadlines may be spelled out in the summary; the rest must be in the headline.
  const signals = [];
  for (const [name, rx] of Object.entries(SIGNALS)) {
    const target = name === 'opportunity' || name === 'deadline' || name === 'credits' ? both : title;
    if (!rx.test(target)) continue;
    if (name === 'deadline' && !CAN_APPLY.test(both)) continue;
    if ((name === 'deadline' || name === 'opportunity') && notAnOffer(title, both)) continue;
    signals.push(name);
  }
  if (source.tier === 1) signals.push('official');
  if (signals.some((s) => ACTIONABLE_SIGNALS.includes(s))) signals.push('actionable');

  let maturity = null;
  if (category !== 'research' && category !== 'industry' && category !== 'markets') {
    for (const [m, rx] of MATURITY) {
      if (rx.test(both)) { maturity = m; break; }
    }
  }

  return { category, regions: [...regions], signals, maturity, reasons };
}

export { KERALA as KERALA_PATTERN, INDIA as INDIA_PATTERN, WORLD as WORLD_PATTERN };
