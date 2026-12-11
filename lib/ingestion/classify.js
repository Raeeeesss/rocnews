/**
 * Rule-based classification: category refinement, regions, and editorial
 * signals (opportunity, breaking, rumour, launch, maturity). Deterministic and
 * explainable; AI enrichment can refine later but never replaces evidence.
 */

const re = (s, flags = 'i') => new RegExp(s, flags);

const TITLE_RULES = {
  security: re(String.raw`\b(ransomware|vulnerabilit(y|ies)|CVE-\d{4}-\d+|zero[- ]day|malware|spyware|phishing|data breach|breached|hack(ed|ers?|ing)|cyber ?attacks?|cybersecurity|exploit(ed|s)?|backdoor|botnet|DDoS)\b`),
  ai: new RegExp(String.raw`\b(AI|A\.I\.|artificial intelligence|LLMs?|large language models?|chatbots?|ChatGPT|Claude|Gemini|OpenAI|Anthropic|DeepMind|machine learning|neural (net|network)s?|generative|GPT-?\d|Copilot|agentic|AI agents?|Llama|Mistral|DeepSeek|Hugging Face|transformer model|foundation models?)\b`),
  startups: re(String.raw`\b(start-?ups?|founders?|seed (round|funding)|pre-seed|series [a-e]\b|raises? (\$|₹|€|£|rs\.?|usd|inr)|raised (\$|₹|€|£)|funding round|venture capital|VC (firm|fund)|accelerators?|incubators?|unicorns?|angel investors?)\b`),
  climate: re(String.raw`\b(climate|emissions?|carbon|net[- ]zero|global warming|heatwaves?|renewables?|solar power|wind power|COP\d+|wildfires?|floods?|drought|glaciers?|biodiversity|pollution)\b`),
  health: re(String.raw`\b(health|hospitals?|vaccines?|virus|outbreak|pandemic|disease|cancer|WHO|medical|medicine|patients?|doctors?|nipah|dengue|malaria|tuberculosis|mental health)\b`),
  policy: re(String.raw`\b(regulat(or|ors|ion|ions|es|ory)|new rules?|guidelines|cabinet approves|notification issued|gazette|bill passed|act amended|policy (on|for)|ministry (of|announces)|government (scheme|announces|launches))\b`),
  research: re(String.raw`\b(study (finds|shows|suggests)|researchers?|scientists?|paper|journal|discover(y|ed)|peer[- ]reviewed|clinical trial|telescope|fossils?|species)\b`),
  business: re(String.raw`\b(shares?|stocks?|markets?|earnings|revenue|profit|IPO|acquisition|acquires?|merger|layoffs?|job cuts|tariffs?|inflation|GDP|economy|interest rates?|Sensex|Nifty|valuation)\b`),
};

const SPORT_RULES = [
  ['cricket', re(String.raw`\b(cricket|IPL|WPL|Test match|ODI|T20I?s?|Ashes|BCCI|ICC|Ranji|wickets?|batters?|bowlers?|innings|Sanju Samson|Kohli|Rohit Sharma|Bumrah)\b`)],
  ['football', re(String.raw`\b(football|soccer|Premier League|Champions League|La Liga|LaLiga|Bundesliga|Serie A|Ligue 1|FIFA|UEFA|World Cup qualif\w*|ISL|I-League|Kerala Blasters|transfer window|goalkeeper|striker|midfielder|penalty shootout|Arsenal|Chelsea|Liverpool|Manchester (City|United)|Real Madrid|Barcelona|Bayern)\b`)],
  ['motorsport', re(String.raw`\b(Formula 1|Formula One|F1|Grand Prix|MotoGP|NASCAR|IndyCar|Verstappen|Hamilton|Norris|Leclerc|Piastri)\b`)],
  ['tennis', re(String.raw`\b(tennis|ATP|WTA|Wimbledon|US Open|French Open|Roland Garros|Australian Open|Djokovic|Alcaraz|Sinner|Swiatek|Sabalenka)\b`)],
  ['more-sports', re(String.raw`\b(badminton|BWF|basketball|NBA|athletics|Olympics?|esports|hockey|kabaddi|chess|boxing|wrestling|golf|rugby|cycling|swimming|Neeraj Chopra|PV Sindhu)\b`)],
];

const KERALA = re(String.raw`\b(Kerala|Keralite|Kochi|Cochin|Ernakulam|Thiruvananthapuram|Trivandrum|Kozhikode|Calicut|Thrissur|Kannur|Kollam|Alappuzha|Alleppey|Palakkad|Malappuram|Kottayam|Idukki|Wayanad|Pathanamthitta|Kasaragod|Sabarimala|Munnar|Vizhinjam|Malayalam|Malayali|KSUM|Technopark|Infopark|Kerala Blasters|Gokulam Kerala|Pinarayi)\b`);
const INDIA = re(String.raw`\b(India|Indian|Indians|New Delhi|Delhi|Mumbai|Bengaluru|Bangalore|Chennai|Hyderabad|Kolkata|Pune|Ahmedabad|Modi|Lok Sabha|Rajya Sabha|BJP|RBI|SEBI|ISRO|rupee|BCCI|IPL|Tamil Nadu|Karnataka|Maharashtra|Gujarat|Andhra Pradesh|Telangana|Uttar Pradesh|Bihar|Rajasthan|Punjab|Assam|Odisha|Goa|DPIIT|NITI Aayog|MeitY|Startup India)\b|₹`);

const SIGNALS = {
  opportunity: re(String.raw`\b(applications? (are |is )?(now )?open|apply (now|by|before|today)|call for (applications|proposals|startups|papers)|last date (to|for)|deadline (for|to|extended)|grants? (of|worth|up to|for startups)|accelerator (programme|program|cohort)|incubation programme|cohort|fellowships?|hackathons?|scholarships?|internships?|free credits|startup credits|cloud credits|API credits|seed fund|innovation challenge|startup challenge|pitch competition|startup programme|startup program)\b`),
  breaking: re(String.raw`\b(breaking|live updates?|live:|just in|developing story)\b`),
  rumour: re(String.raw`\b(reportedly|rumou?rs?|rumou?red|sources say|according to (people|sources)|in talks|set to sign|linked with|leaked|leaks|unconfirmed|could join|eyeing|considering a move)\b`),
  launch: re(String.raw`\b(launch(es|ed)?|unveil(s|ed)?|introduc(es|ed|ing)|releas(es|ed)|now available|generally available|rolls? out|debuts?)\b`),
  funding: re(String.raw`\b(raises?|raised|funding round|series [a-e]|seed round|valuation)\b`),
  deadline: re(String.raw`\b(deadline|last date|closes on|apply by|before \d{1,2} (jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec))`),
};

const MATURITY = [
  ['rumoured', re(String.raw`\b(rumou?red|leak(ed|s)?|reportedly (working on|developing|testing))\b`)],
  ['private_preview', re(String.raw`\b(private preview|invite[- ]only|waitlist|early access)\b`)],
  ['public_preview', re(String.raw`\b(public preview|in preview|preview release|developer preview|research preview)\b`)],
  ['beta', re(String.raw`\b(beta)\b`)],
  ['experimental', re(String.raw`\b(experimental|prototype|research project)\b`)],
  ['available', re(String.raw`\b(generally available|general availability|now available|available (today|now)|rolls? out to (all|everyone)|GA\b)\b`)],
  ['announced', re(String.raw`\b(announc(es|ed)|unveil(s|ed)|coming soon|will launch|plans to launch)\b`)],
];

const NEWS_CATEGORIES_FOR_AI = new Set(['technology', 'business', 'startups', 'world', 'research', 'tools']);
const TECHY = new Set(['technology', 'ai', 'tools', 'startups', 'security']);
const SPORT_CATS = new Set(['sports', 'football', 'cricket', 'motorsport', 'tennis', 'more-sports']);

export function isSportsCategory(cat) {
  return SPORT_CATS.has(cat);
}

/**
 * @param {{title:string, summary?:string}} item
 * @param {{default_category:string, region:string, tier:number}} source
 */
export function classify(item, source) {
  const title = item.title || '';
  const summary = item.summary || '';
  const both = `${title} ${summary}`;
  const base = source.default_category;
  let category = base;
  const reasons = [];

  if (SPORT_CATS.has(base)) {
    if (base === 'sports') {
      for (const [cat, rx] of SPORT_RULES) {
        if (rx.test(title)) { category = cat; reasons.push(`sport:${cat}`); break; }
      }
    }
  } else if (base === 'technology' || base === 'tools') {
    if (TITLE_RULES.security.test(title)) category = 'security';
    else if (TITLE_RULES.ai.test(title)) category = 'ai';
    else if (TITLE_RULES.startups.test(title) && SIGNALS.funding.test(title)) category = 'startups';
  } else if (base === 'business') {
    if (TITLE_RULES.ai.test(title)) category = 'ai';
    else if (TITLE_RULES.startups.test(title)) category = 'startups';
  } else if (base === 'world') {
    if (TITLE_RULES.ai.test(title) && /\b(AI|artificial intelligence|OpenAI|Anthropic|ChatGPT|Gemini)\b/.test(title)) category = 'ai';
    else if (TITLE_RULES.climate.test(title) && /\b(climate|emissions|COP\d+|net[- ]zero|global warming)\b/i.test(title)) category = 'climate';
    else if (source.region !== 'global' && TITLE_RULES.policy.test(title)) category = 'policy';
    else if (TITLE_RULES.startups.test(title) && SIGNALS.funding.test(title)) category = 'startups';
  } else if (base === 'research') {
    if (TITLE_RULES.ai.test(title)) category = 'ai';
    else if (TITLE_RULES.climate.test(title)) category = 'climate';
    else if (TITLE_RULES.health.test(title)) category = 'health';
  }
  if (category !== base) reasons.push(`category:${base}->${category}`);

  // Regions
  // 'section' feeds (e.g. a Kerala section) carry their region on every item;
  // 'mixed' feeds (an Indian outlet's top stories) only when the item mentions it.
  const mixed = source.region_scope === 'mixed' && source.region !== 'global';
  const regions = new Set(mixed ? [] : [source.region]);
  if (!mixed && source.region === 'kerala') regions.add('india');
  if (KERALA.test(both)) { regions.add('kerala'); regions.add('india'); }
  else if (INDIA.test(title) || (source.region !== 'global' && INDIA.test(both))) regions.add('india');
  if (mixed && !regions.size) { regions.add('global'); reasons.push('region:mixed-source-no-local-match'); }
  if (regions.size > 1 && source.region === 'global') regions.add('global');

  // Signals
  const signals = [];
  for (const [name, rx] of Object.entries(SIGNALS)) {
    const target = name === 'opportunity' || name === 'deadline' ? both : title;
    if (rx.test(target)) signals.push(name);
  }
  if (source.tier === 1) signals.push('official');
  if (SPORT_CATS.has(category) && signals.includes('rumour')) signals.push('transfer_rumour');

  // Maturity (technology products only)
  let maturity = null;
  if (TECHY.has(category) || category === 'ai') {
    for (const [m, rx] of MATURITY) {
      if (rx.test(both)) { maturity = m; break; }
    }
  }

  return { category, regions: [...regions], signals, maturity, reasons };
}

export { NEWS_CATEGORIES_FOR_AI, KERALA as KERALA_PATTERN, INDIA as INDIA_PATTERN };
