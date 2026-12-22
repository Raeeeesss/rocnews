/**
 * Public news sections (IT/tech only). Category slugs match db/seed/taxonomy.js.
 * `short` is the nav label; `title` is the page heading.
 */
export const CATEGORY_SECTIONS = {
  ai: { title: 'AI', short: 'AI', description: 'Model releases, agents, AI products and the labs building them.', categories: ['ai'] },
  developers: { title: 'Developers', short: 'Developers', description: 'Languages, frameworks, APIs, cloud platforms and release notes.', categories: ['developers'] },
  apps: { title: 'Apps & Platforms', short: 'Apps', description: 'Features rolling out on WhatsApp, Android, iOS, Windows, browsers and social apps — including betas only some people get.', categories: ['apps'] },
  devices: { title: 'Devices', short: 'Devices', description: 'Phones, laptops, chips and gadgets.', categories: ['devices'] },
  security: { title: 'Security', short: 'Security', description: 'Vulnerabilities, breaches, patches and advisories you may need to act on.', categories: ['security'] },
  startups: { title: 'Startups', short: 'Startups', description: 'Funding, accelerators, credits and programmes for founders.', categories: ['startups'] },
  tools: { title: 'Launches & Tools', short: 'Launches', description: 'New products, developer tools and open-source projects.', categories: ['tools'] },
  research: { title: 'Research', short: 'Research', description: 'AI and computer-science papers and lab results.', categories: ['research'] },
  industry: { title: 'Tech Industry', short: 'Industry', description: 'Big Tech business, deals, layoffs, regulation and policy.', categories: ['industry'] },
  markets: { title: 'Markets', short: 'Markets', description: 'Tech stocks, earnings, listings and crypto prices: what traders need to know.', categories: ['markets'] },
};

export const SECTIONS = {
  latest: { title: 'Latest', description: 'Every story the moment RocNews has it, newest first. New stories come in at the top by themselves.', sort: 'latest' },
  world: { title: 'World', description: 'Technology news from every country: Asia, Europe, the Middle East, Africa, the Americas and Oceania.', region: 'world' },
  india: { title: 'India Tech', description: 'Indian startups, apps, policy and the companies building tech in India.', region: 'india' },
  ...CATEGORY_SECTIONS,
};

export const CATEGORY_SLUGS = Object.keys(CATEGORY_SECTIONS);

export const CATEGORY_LABELS = Object.fromEntries(Object.entries(CATEGORY_SECTIONS).map(([k, v]) => [k, v.short]));

export const CATEGORY_HREF = Object.fromEntries(CATEGORY_SLUGS.map((k) => [k, `/${k}`]));
