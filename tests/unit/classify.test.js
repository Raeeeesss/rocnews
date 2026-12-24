import { describe, expect, it } from 'vitest';
import { ACTIONABLE_SIGNALS, CATEGORY_SLUGS, classify } from '@/lib/ingestion/classify.js';
import { CATEGORY_SLUGS as SECTION_SLUGS } from '@/lib/sections.js';
import { CATEGORIES } from '@/db/seed/taxonomy.js';

const src = (over = {}) => ({ default_category: 'industry', region: 'global', tier: 2, region_scope: 'section', ...over });

describe('classify', () => {
  it('uses one category list everywhere (classifier, sections, seed taxonomy)', () => {
    expect([...CATEGORY_SLUGS].sort()).toEqual([...SECTION_SLUGS].sort());
    expect(CATEGORIES.map((c) => c.slug).sort()).toEqual([...CATEGORY_SLUGS].sort());
  });

  it('refines broad tech feeds into security / ai / apps / devices / startups', () => {
    expect(classify({ title: 'Ransomware gang hits hospital network' }, src()).category).toBe('security');
    expect(classify({ title: 'OpenAI ships a new model for coding' }, src()).category).toBe('ai');
    expect(classify({ title: 'WhatsApp rolls out usernames in India' }, src()).category).toBe('apps');
    expect(classify({ title: 'Snapdragon 8 Elite Gen 3 benchmarks leak' }, src()).category).toBe('devices');
    expect(classify({ title: 'Kochi startup raises $5M seed round' }, src({ default_category: 'startups' })).category).toBe('startups');
  });

  it('matches brand names case-sensitively, so ordinary words stay where they are', () => {
    expect(classify({ title: 'Survey shows a strong signal for chip demand' }, src()).category).toBe('industry');
    expect(classify({ title: 'Signal app adds usernames' }, src()).category).toBe('apps');
  });

  it('security always wins, even on an AI-lab feed', () => {
    expect(classify({ title: 'Zero-day in AI coding agent exploited in the wild' }, src({ default_category: 'ai' })).category).toBe('security');
  });

  it('keeps specialist feeds in their own category', () => {
    expect(classify({ title: 'New WhatsApp bot built with Claude' }, src({ default_category: 'developers' })).category).toBe('developers');
    expect(classify({ title: 'Benchmarking LLM agents on Android apps' }, src({ default_category: 'research' })).category).toBe('research');
  });

  it('skips shopping and deal posts as noise', () => {
    const c = classify({ title: 'Best Black Friday laptop deals: 40% off MacBooks' }, src({ default_category: 'devices' }));
    expect(c.skip).toBe('noise');
    for (const title of ['The 12 Best Gifts for Music Lovers', 'Hotels.com Coupon Codes: 50% Off for December 2026', '25 best gifts to buy this year']) {
      expect(classify({ title }, src({ default_category: 'industry' })).skip).toBe('noise');
    }
    expect(classify({ title: 'Best practices for securing Kubernetes clusters' }, src({ default_category: 'developers' })).skip).toBeUndefined();
  });

  it('keeps only tech items from mixed community feeds', () => {
    const hn = src({ default_category: 'tools', config: { requireTechMatch: true } });
    expect(classify({ title: 'Senate passes farm subsidy bill' }, hn).skip).toBe('off_topic');
    expect(classify({ title: 'Rust 2.0 compiler released' }, hn).skip).toBeUndefined();
    expect(classify({ title: 'Show HN: A habit tracker for families' }, hn).category).toBe('tools');
    expect(classify({ title: 'Show HN: A tiny database in one file' }, hn).category).toBe('developers');
  });

  it('keeps only technology news from general news outlets’ feeds', () => {
    const bbc = src({ slug: 'bbc-technology' });
    for (const title of [
      'Palace warning over Andrew bankers’ North Korea links',
      'Delhi protest: Pensioners, govt employees from 28 states gather at Ramlila Maidan',
      'Textile, apparel sector welcome zero duty access to Canada',
      'My favorite albums of 2026',
      'LPG cylinder price cut by ₹50 from today',
      'Petrol and diesel prices unchanged in Delhi',
      'Gold price today: rates rise in Kerala',
      'Marriott invests ₹50 crore in travel startup',
      'IPL auction: full list of players sold',
    ]) {
      expect(classify({ title }, bbc).skip).toBe('off_topic');
    }
    for (const title of [
      'Cloudflare to stop its 1.1.1.1 DNS service in Belgium on January 2',
      'TechCrunch Mobility: Rivian’s big autonomy bet is starting to pay off',
      'Guardrails will build confidence around AI agents: Salesforce South Asia CEO',
      'Nvidia shares hit a record as AI chip demand grows',
      'Kindle e-readers get a new colour screen',
    ]) {
      expect(classify({ title }, bbc).skip).toBeUndefined();
    }
    // A dedicated tech outlet is not checked.
    expect(classify({ title: 'My favorite albums of 2026' }, src({ slug: 'techcrunch' })).skip).toBeUndefined();
  });

  it('puts stocks, earnings and crypto under Markets', () => {
    for (const title of [
      'Nvidia shares hit a record after earnings beat estimates',
      'Bitcoin falls below $80,000 as crypto traders sell',
      'Chip designer files for Nasdaq IPO',
      'Infosys Q3 results: profit rises 8%',
    ]) {
      expect(classify({ title }, src()).category).toBe('markets');
    }
    expect(classify({ title: 'Wall Street Journal launches an AI search tool' }, src()).category).not.toBe('markets');
    expect(classify({ title: 'Company announces beta results in earnings call' }, src()).maturity).toBeNull();
  });

  it('tags news about countries beyond the US, UK and India as World', () => {
    expect(classify({ title: 'Japan passes a law on AI chips' }, src()).regions).toContain('world');
    expect(classify({ title: 'Kenya startup launches a payments app' }, src()).regions).toContain('world');
    expect(classify({ title: 'Seoul start-up wins chip deal' }, src({ country: 'KR' })).regions).toContain('world');
    expect(classify({ title: 'Apple ships iOS 26.2' }, src({ country: 'US' })).regions).not.toContain('world');
  });

  it('section feeds carry their region; Kerala folds into India', () => {
    expect(classify({ title: 'Local startup mission opens applications' }, src({ region: 'india' })).regions).toEqual(['india']);
    expect(classify({ title: 'KSUM opens applications for its accelerator' }, src()).regions.sort()).toEqual(['global', 'india']);
  });

  it('mixed-scope Indian feeds only tag India when the item mentions it', () => {
    const mixed = src({ region: 'india', region_scope: 'mixed' });
    const global = classify({ title: 'Apple ships iOS 27.2 with new features' }, mixed);
    expect(global.regions).toEqual(['global']);
    expect(global.reasons).toContain('region:mixed-source-no-local-match');
    expect(classify({ title: 'NPCI adds UPI credit lines for startups' }, mixed).regions).toEqual(['india']);
  });

  it('flags offers, early access and deadlines as actionable', () => {
    const credits = classify({ title: 'Anthropic offers startups $25K in free credits', summary: 'Apply by 30 Jan 2027.' }, src({ default_category: 'ai', tier: 1 }));
    expect(credits.signals).toEqual(expect.arrayContaining(['credits', 'deadline', 'official', 'actionable']));
    const beta = classify({ title: 'WhatsApp is testing a new privacy feature for select beta testers' }, src({ default_category: 'apps' }));
    expect(beta.signals).toEqual(expect.arrayContaining(['early_access', 'beta', 'actionable']));
    expect(ACTIONABLE_SIGNALS).toContain('early_access');
  });

  it('never tells a reader to apply for a trade truce or a court date', () => {
    const summary = 'The deadline extended by six months gives both sides time. The deadline for a deal was January 10.';
    for (const title of ['US-China trade truce extended by six months, Bessent says', 'Judge sets deadline for Google to share search data', 'EU AI Act compliance deadline nears']) {
      const { signals } = classify({ title, summary }, src());
      for (const s of ['opportunity', 'deadline', 'actionable']) expect(signals).not.toContain(s);
    }
    const real = classify({ title: 'Google for Startups accelerator: applications close soon', summary: 'Apply by 30 January.' }, src());
    expect(real.signals).toEqual(expect.arrayContaining(['opportunity', 'deadline', 'actionable']));
  });

  it('does not call places already given out an offer, but keeps a real call', () => {
    const given = classify({ title: 'India Clears 23 Deep Tech Projects for ₹1,214 Cr Under Second RDI Cohort: Report', summary: 'The second cohort includes AI and robotics.' }, src());
    for (const s of ['opportunity', 'deadline', 'actionable']) expect(given.signals).not.toContain(s);
    const gift = classify({ title: "Apple's Christmas Gift Shipping Deadline Is Today", summary: 'Apply an education discount or trade-in credits when you order by today.' }, src());
    for (const s of ['opportunity', 'deadline']) expect(gift.signals).not.toContain(s);
    const call = classify({ title: 'Google picks its new accelerator cohort', summary: 'Applications are now open for the next one.' }, src());
    expect(call.signals).toContain('opportunity');
  });

  it('leaves bank tax demands and trade diplomacy out of general outlets’ feeds', () => {
    const bbc = src({ slug: 'bbc-technology' });
    const summary = 'It could affect AI companies.';
    expect(classify({ title: 'ICICI Bank faces ₹17.16 crore tax demand from West Bengal revenue department', summary }, bbc).skip).toBe('off_topic');
    expect(classify({ title: 'US-China trade truce extended by six months, Bessent says', summary }, bbc).skip).toBe('off_topic');
    expect(classify({ title: 'What the trade truce means for Nvidia and AI chips' }, bbc).skip).toBeUndefined();
  });

  it('marks rumours and plain launches without making them actionable', () => {
    const rumour = classify({ title: 'Apple reportedly in talks to buy AI startup' }, src());
    expect(rumour.signals).toContain('rumour');
    expect(rumour.signals).not.toContain('actionable');
    const launch = classify({ title: 'Google launches Gemini 4 for Workspace' }, src({ default_category: 'ai' }));
    expect(launch.signals).toContain('launch');
    expect(launch.signals).not.toContain('actionable');
  });

  it('assigns product maturity except for research and industry news', () => {
    expect(classify({ title: 'Gemini feature now available to everyone' }, src({ default_category: 'ai' })).maturity).toBe('available');
    expect(classify({ title: 'New agent enters public preview' }, src({ default_category: 'tools' })).maturity).toBe('public_preview');
    expect(classify({ title: 'Company announces beta results in earnings call' }, src()).maturity).toBeNull();
  });
});
