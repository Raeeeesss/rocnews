/** Public news sections: route → query definition and copy. */
export const SPORTS_CATEGORIES = ['sports', 'football', 'cricket', 'motorsport', 'tennis', 'more-sports'];

export const SECTIONS = {
  latest: { title: 'Latest', description: 'Everything RocNews has verified and published, newest first.', sort: 'latest' },
  world: { title: 'World', description: 'Geopolitics, policy, health and climate — ranked by importance, not clicks.', categories: ['world', 'policy', 'health', 'climate'] },
  india: { title: 'India', description: 'National news, policy, business and technology from India.', region: 'india', excludeCategories: SPORTS_CATEGORIES },
  kerala: { title: 'Kerala', description: 'Kerala news, government, startups and the state’s technology ecosystem.', region: 'kerala' },
  technology: { title: 'Technology', description: 'Platforms, chips, security and the companies building them.', categories: ['technology', 'security'] },
  ai: { title: 'AI', description: 'Model releases, research, policy and the business of artificial intelligence.', categories: ['ai'] },
  startups: { title: 'Startups', description: 'Funding, launches and founder news — plus programmes you can apply to.', categories: ['startups'] },
  business: { title: 'Business', description: 'Markets, companies, deals and the economy.', categories: ['business'] },
  research: { title: 'Research', description: 'Science and research news, and new papers in AI.', categories: ['research', 'health', 'climate'] },
  sports: { title: 'Sports', description: 'Football, cricket, motorsport, tennis and more.', categories: SPORTS_CATEGORIES },
};

export const SPORT_PAGES = {
  football: { title: 'Football', categories: ['football'], sport: 'football' },
  cricket: { title: 'Cricket', categories: ['cricket'], sport: 'cricket' },
  motorsport: { title: 'Motorsport', categories: ['motorsport'], sport: 'motorsport' },
  tennis: { title: 'Tennis', categories: ['tennis'], sport: 'tennis' },
  more: { title: 'More sports', categories: ['more-sports', 'sports'], sport: 'other' },
};

export const CATEGORY_LABELS = {
  world: 'World', business: 'Business', technology: 'Technology', ai: 'AI', startups: 'Startups', tools: 'Tools',
  research: 'Research', health: 'Health', climate: 'Climate', security: 'Security', policy: 'Policy', sports: 'Sports',
  football: 'Football', cricket: 'Cricket', motorsport: 'Motorsport', tennis: 'Tennis', 'more-sports': 'Sports',
};

export const CATEGORY_HREF = {
  world: '/world', business: '/business', technology: '/technology', ai: '/ai', startups: '/startups', tools: '/tools',
  research: '/research', health: '/research', climate: '/research', security: '/technology', policy: '/world', sports: '/sports',
  football: '/sports/football', cricket: '/sports/cricket', motorsport: '/sports/motorsport', tennis: '/sports/tennis', 'more-sports': '/sports/more',
};
