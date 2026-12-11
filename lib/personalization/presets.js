/**
 * Optional personalisation presets. Applying one sets interests, regions,
 * opportunity types and a starter set of follows; every value stays editable.
 * The Rocduert preset reflects the product owner's focus (AI, developer tools,
 * startup programmes, India/Kerala ecosystem) and is offered to everyone.
 */
export const PRESETS = {
  developer: {
    label: 'Developer',
    description: 'AI, developer tools, open-source models, research papers, security advisories and cloud/AI credit programmes.',
    interests: ['ai', 'technology', 'tools', 'research', 'security'],
    regions: ['global'],
    opportunityTypes: ['cloud_credits', 'ai_credits', 'saas_credits', 'hackathon'],
    indiaEligibleOnly: false,
    follow: ['openai', 'anthropic', 'github', 'hugging-face', 'vercel', 'supabase', 'cloudflare', 'open-source', 'cybersecurity'],
  },
  founder: {
    label: 'Founder',
    description: 'Startup funding, accelerators, grants, credits, policy that affects startups, and the companies shaping your market.',
    interests: ['startups', 'business', 'ai', 'policy', 'technology'],
    regions: ['global', 'india'],
    opportunityTypes: ['accelerator', 'incubator', 'grant', 'government_funding', 'cloud_credits', 'ai_credits', 'saas_credits', 'competition'],
    indiaEligibleOnly: false,
    follow: ['y-combinator', 'startup-funding', 'startup-india', 'ai-regulation', 'stripe', 'razorpay'],
  },
  rocduert: {
    label: 'Rocduert',
    description: 'The Rocduert focus: AI and developer tooling, startup programmes open to Indian founders, and the Kerala/India ecosystem.',
    interests: ['ai', 'tools', 'startups', 'technology', 'research', 'business'],
    regions: ['global', 'india', 'kerala'],
    opportunityTypes: ['accelerator', 'incubator', 'grant', 'government_funding', 'cloud_credits', 'ai_credits', 'saas_credits', 'hackathon', 'competition'],
    indiaEligibleOnly: true,
    follow: ['anthropic', 'openai', 'hugging-face', 'ksum', 'startup-india', 'technopark', 'kerala-government', 'artificial-intelligence', 'open-source'],
  },
  sports: {
    label: 'Sports',
    description: 'Football and cricket first, with motorsport and tennis; Indian and Kerala teams included.',
    interests: ['sports', 'football', 'cricket', 'motorsport', 'tennis'],
    regions: ['global', 'india', 'kerala'],
    opportunityTypes: [],
    indiaEligibleOnly: false,
    follow: ['india-cricket', 'ipl', 'premier-league', 'kerala-blasters', 'isl', 'formula-1', 'uefa'],
  },
};

export const PRESET_KEYS = Object.keys(PRESETS);
