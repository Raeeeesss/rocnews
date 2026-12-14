/** Category taxonomy (IT/tech only). Regions (global / india) are a separate dimension. */
export const CATEGORIES = [
  { slug: 'ai', name: 'AI', description: 'Models, agents, AI products and the companies building them.', sort: 10 },
  { slug: 'developers', name: 'Developers', description: 'Languages, frameworks, APIs, cloud, open source and release notes.', sort: 20 },
  { slug: 'apps', name: 'Apps & Platforms', description: 'Features rolling out on WhatsApp, Android, iOS, Windows, browsers and social apps.', sort: 30 },
  { slug: 'devices', name: 'Devices', description: 'Phones, laptops, chips and gadgets.', sort: 40 },
  { slug: 'security', name: 'Security', description: 'Vulnerabilities, breaches, patches and advisories.', sort: 50 },
  { slug: 'startups', name: 'Startups', description: 'Funding, accelerators, programmes and founder news.', sort: 60 },
  { slug: 'tools', name: 'Launches & Tools', description: 'New products, developer tools and open-source projects.', sort: 70 },
  { slug: 'research', name: 'Research', description: 'AI and computer-science papers and lab results.', sort: 80 },
  { slug: 'industry', name: 'Tech Industry', description: 'Big Tech business, deals, layoffs, regulation and policy.', sort: 90 },
  { slug: 'markets', name: 'Markets', description: 'Tech stocks, earnings, listings and crypto: what traders need to know.', sort: 95 },
];

/**
 * Entity dictionary for rule-based entity extraction.
 * `terms` are matched on word boundaries. A term containing an uppercase
 * letter is matched case-sensitively (so "Apple" ≠ "apple"); an all-lowercase
 * term is matched case-insensitively.
 */
export const ENTITIES = [
  // AI labs & big tech
  { slug: 'openai', name: 'OpenAI', kind: 'company', terms: ['OpenAI'], url: 'https://openai.com', featured: true },
  { slug: 'anthropic', name: 'Anthropic', kind: 'company', terms: ['Anthropic'], url: 'https://www.anthropic.com', featured: true },
  { slug: 'google', name: 'Google', kind: 'company', terms: ['Google', 'Alphabet', 'DeepMind'], url: 'https://about.google', featured: true },
  { slug: 'microsoft', name: 'Microsoft', kind: 'company', terms: ['Microsoft', 'Azure'], url: 'https://www.microsoft.com', featured: true },
  { slug: 'apple', name: 'Apple', kind: 'company', terms: ['Apple'], url: 'https://www.apple.com', featured: true },
  { slug: 'meta', name: 'Meta', kind: 'company', terms: ['Meta Platforms', 'Meta', 'Facebook', 'Llama'], url: 'https://about.meta.com', featured: true },
  { slug: 'amazon', name: 'Amazon', kind: 'company', terms: ['Amazon', 'AWS'], url: 'https://www.aboutamazon.com', featured: true },
  { slug: 'nvidia', name: 'NVIDIA', kind: 'company', terms: ['Nvidia', 'NVIDIA'], url: 'https://www.nvidia.com', featured: true },
  { slug: 'amd', name: 'AMD', kind: 'company', terms: ['AMD'], url: 'https://www.amd.com' },
  { slug: 'intel', name: 'Intel', kind: 'company', terms: ['Intel'], url: 'https://www.intel.com' },
  { slug: 'qualcomm', name: 'Qualcomm', kind: 'company', terms: ['Qualcomm', 'Snapdragon'], url: 'https://www.qualcomm.com' },
  { slug: 'tsmc', name: 'TSMC', kind: 'company', terms: ['TSMC'], url: 'https://www.tsmc.com' },
  { slug: 'samsung', name: 'Samsung', kind: 'company', terms: ['Samsung', 'Galaxy'], url: 'https://www.samsung.com' },
  { slug: 'xai', name: 'xAI', kind: 'company', terms: ['xAI', 'Grok'], url: 'https://x.ai' },
  { slug: 'mistral', name: 'Mistral AI', kind: 'company', terms: ['Mistral AI', 'Mistral'], url: 'https://mistral.ai' },
  { slug: 'deepseek', name: 'DeepSeek', kind: 'company', terms: ['DeepSeek'], url: 'https://www.deepseek.com' },
  { slug: 'hugging-face', name: 'Hugging Face', kind: 'company', terms: ['Hugging Face', 'HuggingFace'], url: 'https://huggingface.co' },
  { slug: 'perplexity', name: 'Perplexity', kind: 'company', terms: ['Perplexity'], url: 'https://www.perplexity.ai' },
  { slug: 'alibaba', name: 'Alibaba', kind: 'company', terms: ['Alibaba', 'Qwen'], url: 'https://www.alibabagroup.com' },
  { slug: 'bytedance', name: 'ByteDance', kind: 'company', terms: ['ByteDance', 'TikTok'], url: 'https://www.bytedance.com' },

  // Developer platforms & SaaS
  { slug: 'github', name: 'GitHub', kind: 'company', terms: ['GitHub'], url: 'https://github.com', featured: true },
  { slug: 'cloudflare', name: 'Cloudflare', kind: 'company', terms: ['Cloudflare'], url: 'https://www.cloudflare.com' },
  { slug: 'vercel', name: 'Vercel', kind: 'company', terms: ['Vercel', 'Next.js'], url: 'https://vercel.com' },
  { slug: 'supabase', name: 'Supabase', kind: 'company', terms: ['Supabase'], url: 'https://supabase.com' },
  { slug: 'stripe', name: 'Stripe', kind: 'company', terms: ['Stripe'], url: 'https://stripe.com' },
  { slug: 'cursor', name: 'Cursor', kind: 'product', terms: ['Cursor AI', 'Anysphere'], url: 'https://cursor.com' },
  { slug: 'figma', name: 'Figma', kind: 'company', terms: ['Figma'], url: 'https://www.figma.com' },
  { slug: 'notion', name: 'Notion', kind: 'company', terms: ['Notion'], url: 'https://www.notion.com' },
  { slug: 'linear', name: 'Linear', kind: 'company', terms: ['Linear app'], url: 'https://linear.app' },

  // Products & platforms people use every day
  { slug: 'claude', name: 'Claude', kind: 'product', terms: ['Claude'], url: 'https://claude.com', featured: true },
  { slug: 'chatgpt', name: 'ChatGPT', kind: 'product', terms: ['ChatGPT', 'GPT-5', 'GPT-6'], url: 'https://chatgpt.com', featured: true },
  { slug: 'gemini', name: 'Gemini', kind: 'product', terms: ['Gemini'], url: 'https://gemini.google.com', featured: true },
  { slug: 'copilot', name: 'Copilot', kind: 'product', terms: ['Copilot'], url: 'https://copilot.microsoft.com' },
  { slug: 'whatsapp', name: 'WhatsApp', kind: 'product', terms: ['WhatsApp'], url: 'https://www.whatsapp.com', featured: true },
  { slug: 'instagram', name: 'Instagram', kind: 'product', terms: ['Instagram', 'Threads'], url: 'https://www.instagram.com' },
  { slug: 'android', name: 'Android', kind: 'product', terms: ['Android', 'Pixel'], url: 'https://www.android.com', featured: true },
  { slug: 'ios', name: 'iOS & macOS', kind: 'product', terms: ['iOS', 'iPadOS', 'macOS', 'iPhone', 'iPad', 'Mac'], url: 'https://www.apple.com/ios', featured: true },
  { slug: 'windows', name: 'Windows', kind: 'product', terms: ['Windows 11', 'Windows 12', 'Windows'], url: 'https://www.microsoft.com/windows' },
  { slug: 'chrome', name: 'Chrome', kind: 'product', terms: ['Chrome', 'Chromium', 'ChromeOS'], url: 'https://www.google.com/chrome' },
  { slug: 'telegram', name: 'Telegram', kind: 'product', terms: ['Telegram'], url: 'https://telegram.org' },
  { slug: 'x-twitter', name: 'X (Twitter)', kind: 'product', terms: ['Twitter', 'X Corp'], url: 'https://x.com' },
  { slug: 'youtube', name: 'YouTube', kind: 'product', terms: ['YouTube'], url: 'https://www.youtube.com' },
  { slug: 'upi', name: 'UPI', kind: 'product', terms: ['UPI', 'NPCI'], url: 'https://www.npci.org.in' },

  // Indian tech
  { slug: 'jio', name: 'Reliance Jio', kind: 'company', terms: ['Jio', 'Reliance Jio'], url: 'https://www.jio.com' },
  { slug: 'airtel', name: 'Bharti Airtel', kind: 'company', terms: ['Airtel'], url: 'https://www.airtel.in' },
  { slug: 'tcs', name: 'TCS', kind: 'company', terms: ['TCS', 'Tata Consultancy Services'], url: 'https://www.tcs.com', featured: true },
  { slug: 'infosys', name: 'Infosys', kind: 'company', terms: ['Infosys'], url: 'https://www.infosys.com', featured: true },
  { slug: 'wipro', name: 'Wipro', kind: 'company', terms: ['Wipro'], url: 'https://www.wipro.com' },
  { slug: 'hcltech', name: 'HCLTech', kind: 'company', terms: ['HCLTech', 'HCL Technologies'], url: 'https://www.hcltech.com' },
  { slug: 'flipkart', name: 'Flipkart', kind: 'company', terms: ['Flipkart'], url: 'https://www.flipkart.com' },
  { slug: 'zomato', name: 'Zomato (Eternal)', kind: 'company', terms: ['Zomato', 'Blinkit'], url: 'https://www.eternal.com' },
  { slug: 'swiggy', name: 'Swiggy', kind: 'company', terms: ['Swiggy'], url: 'https://www.swiggy.com' },
  { slug: 'paytm', name: 'Paytm', kind: 'company', terms: ['Paytm'], url: 'https://paytm.com' },
  { slug: 'zerodha', name: 'Zerodha', kind: 'company', terms: ['Zerodha'], url: 'https://zerodha.com' },
  { slug: 'razorpay', name: 'Razorpay', kind: 'company', terms: ['Razorpay'], url: 'https://razorpay.com' },
  { slug: 'zoho', name: 'Zoho', kind: 'company', terms: ['Zoho'], url: 'https://www.zoho.com' },
  { slug: 'freshworks', name: 'Freshworks', kind: 'company', terms: ['Freshworks'], url: 'https://www.freshworks.com' },
  { slug: 'krutrim', name: 'Krutrim', kind: 'company', terms: ['Ola Krutrim', 'Krutrim'], url: 'https://www.olakrutrim.com' },
  { slug: 'sarvam', name: 'Sarvam AI', kind: 'company', terms: ['Sarvam AI', 'Sarvam'], url: 'https://www.sarvam.ai' },

  // Programmes & public bodies relevant to tech
  { slug: 'y-combinator', name: 'Y Combinator', kind: 'organisation', terms: ['Y Combinator', 'YC'], url: 'https://www.ycombinator.com' },
  { slug: 'european-union', name: 'European Union', kind: 'organisation', terms: ['European Union', 'European Commission', 'EU'], url: 'https://european-union.europa.eu' },
  { slug: 'meity', name: 'MeitY', kind: 'organisation', terms: ['MeitY', 'Ministry of Electronics and Information Technology'], url: 'https://www.meity.gov.in' },
  { slug: 'startup-india', name: 'Startup India', kind: 'organisation', terms: ['Startup India', 'DPIIT'], url: 'https://www.startupindia.gov.in', featured: true },
  { slug: 'ksum', name: 'Kerala Startup Mission', kind: 'organisation', terms: ['Kerala Startup Mission', 'KSUM'], url: 'https://startupmission.kerala.gov.in' },
  { slug: 'cisa', name: 'CISA', kind: 'organisation', terms: ['CISA'], url: 'https://www.cisa.gov' },

  // Topics
  { slug: 'artificial-intelligence', name: 'Artificial intelligence', kind: 'topic', terms: ['artificial intelligence', 'generative ai', 'large language model', 'LLM', 'AI model', 'AI agent'], featured: true },
  { slug: 'ai-agents', name: 'AI agents', kind: 'topic', terms: ['AI agent', 'AI agents', 'agentic', 'coding agent', 'coding agents'] },
  { slug: 'open-source', name: 'Open source', kind: 'topic', terms: ['open source', 'open-source', 'open-weight'], featured: true },
  { slug: 'free-credits', name: 'Free credits & programmes', kind: 'topic', terms: ['free credits', 'startup credits', 'cloud credits', 'API credits', 'startup program', 'startup programme', 'for startups'], featured: true },
  { slug: 'early-access', name: 'Early access & betas', kind: 'topic', terms: ['early access', 'waitlist', 'beta testers', 'public beta', 'developer preview', 'rolling out'], featured: true },
  { slug: 'semiconductors', name: 'Semiconductors', kind: 'topic', terms: ['semiconductor', 'semiconductors', 'chipmaker', 'chip export'] },
  { slug: 'cybersecurity', name: 'Cybersecurity', kind: 'topic', terms: ['ransomware', 'vulnerability', 'data breach', 'cyberattack', 'zero-day', 'malware'], featured: true },
  { slug: 'privacy', name: 'Privacy', kind: 'topic', terms: ['privacy', 'end-to-end encryption', 'data protection', 'DPDP'] },
  { slug: 'quantum-computing', name: 'Quantum computing', kind: 'topic', terms: ['quantum computing', 'quantum computer', 'qubit', 'qubits'] },
  { slug: 'robotics', name: 'Robotics', kind: 'topic', terms: ['robotics', 'humanoid robot', 'humanoid robots'] },
  { slug: 'startup-funding', name: 'Startup funding', kind: 'topic', terms: ['raises', 'funding round', 'Series A', 'Series B', 'Series C', 'seed round', 'valuation'], featured: true },
  { slug: 'ai-regulation', name: 'AI regulation', kind: 'topic', terms: ['AI Act', 'AI regulation', 'AI safety bill', 'AI policy'] },
];
