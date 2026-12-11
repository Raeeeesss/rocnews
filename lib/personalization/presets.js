/**
 * Optional personalisation presets. Applying one sets interests, regions,
 * opportunity types, alert categories and a starter set of follows; every
 * value stays editable. Keys must match user_preferences_preset_check.
 */
export const PRESETS = {
  developer: {
    label: 'Developer',
    description: 'Developer platforms, AI models and APIs, open source, security advisories and free cloud/AI credits.',
    interests: ['developers', 'ai', 'tools', 'security'],
    regions: ['global'],
    opportunityTypes: ['cloud_credits', 'ai_credits', 'saas_credits', 'hackathon'],
    indiaEligibleOnly: false,
    follow: ['openai', 'anthropic', 'github', 'hugging-face', 'vercel', 'supabase', 'cloudflare', 'open-source'],
  },
  founder: {
    label: 'Founder',
    description: 'Startup funding, accelerators, credits and programmes, AI products and the policy that affects startups.',
    interests: ['startups', 'ai', 'industry', 'tools'],
    regions: ['global', 'india'],
    opportunityTypes: ['accelerator', 'incubator', 'grant', 'government_funding', 'cloud_credits', 'ai_credits', 'saas_credits', 'competition'],
    indiaEligibleOnly: false,
    follow: ['y-combinator', 'startup-funding', 'startup-india', 'free-credits', 'ai-regulation', 'razorpay'],
  },
  ai: {
    label: 'AI watcher',
    description: 'Every model release, AI product feature and early-access programme from the labs and Big Tech, as it happens.',
    interests: ['ai', 'apps', 'research', 'tools'],
    regions: ['global'],
    opportunityTypes: ['ai_credits', 'cloud_credits', 'research_grant'],
    indiaEligibleOnly: false,
    follow: ['openai', 'anthropic', 'google', 'meta', 'hugging-face', 'claude', 'chatgpt', 'gemini', 'ai-agents', 'early-access'],
  },
  security: {
    label: 'Security',
    description: 'Vulnerabilities, breaches, patches and government advisories, plus the platforms they affect.',
    interests: ['security', 'developers', 'apps'],
    regions: ['global', 'india'],
    opportunityTypes: [],
    indiaEligibleOnly: false,
    follow: ['cybersecurity', 'cisa', 'privacy', 'microsoft', 'google', 'apple'],
  },
};

export const PRESET_KEYS = Object.keys(PRESETS);
