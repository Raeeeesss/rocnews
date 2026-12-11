# RocNews — Design research (2026-12-11)

## Method

1. **Measured survey.** A Playwright script visited 110 sites (52 tech publications, 20 company newsrooms and product blogs, 22 general news brands, 16 aggregators and readers), captured desktop (1280×800) and mobile (390×844) screenshots, and read computed styles from each page: paragraph size and line height, heading size and weight, font families, header height, visible header links, centred content width, images above the fold, corner radii, dark-mode CSS, and ad iframes. 95 sites returned measurable pages; 15 blocked automated browsers (Reuters, NYT, Bloomberg, Wired, Ars Technica, Product Hunt and others).
2. **Visual review.** Screenshots of the 24 cleanest or most relevant sites were reviewed side by side: Techmeme, Ground News, Particle, daily.dev, The Verge, Platformer, The Information, The Ken, Anthropic News, the Vercel blog, Linear Now, the GitHub changelog, AP, Axios, News Minimalist, Perplexity Discover, TLDR, Simon Willison, 404 Media and Inc42.

Screenshots are kept locally for reference only; they are not part of the product or the repository.

## What the numbers say (medians across 95 sites)

| Measure | Median (p25–p75) | RocNews choice |
|---|---|---|
| Body text | 16 px (14–17) | 16 px, 15 px for dense lists |
| Line height | 1.50 (1.40–1.50) | 1.55 body, 1.3 headlines |
| First headline size | 26 px (19–36) | 28 px page titles, 17–18 px list headlines |
| Heading weight | 700 most common | 700 headlines, 600 list items |
| Font families in visible text | 2 | 2: Manrope (text) + Geist Mono (time, sources, labels) |
| Header height | 77 px (64–124) | 60 px app bar |
| Visible header links | 9 (4–18) | 0 in the bar on mobile, 7 sections in a sidebar on desktop |
| Centred content width (1280 px viewport) | 1,140 px (1,049–1,212) | 1,200 px shell; 720 px reading column |
| Images above the fold | 3; 13% use none | None by default: text-first, category glyphs instead |
| Corner radius | 4–8 px | 10 px cards, 999 px chips |
| Dark-mode CSS | 24% of sites | Yes: system setting plus a manual toggle |
| Ad iframes | 27% of sites | None |
| Mobile menu button | 64% of sites | Bottom tab bar instead (app-style, installable) |

## What the clean sites have in common

- **Text first, images only when they carry information.** Anthropic News, TLDR, Techmeme, News Minimalist and the GitHub changelog are readable at a glance because a headline, a source and a time do the work. RocNews doesn't store publisher images, so this suits it.
- **Small typed labels.** GitHub's changelog (`RELEASE`, `IMPROVEMENT`) and Anthropic's category pills tell you what kind of item it is before you read it. RocNews uses the same idea for signals that matter to its readers: `FREE`, `CREDITS`, `EARLY ACCESS`, `BETA`, `DEADLINE`, `LAUNCH`.
- **Dated timelines for things that change.** Linear Now and the GitHub changelog group by date. RocNews uses this for the "Act now" feed (programmes, credits, early access, deadlines).
- **Evidence in the list.** Techmeme's "More:" line and Ground News's "1/96 sources" show corroboration without a click; News Minimalist shows a significance score. RocNews shows source count and its importance score with the reason.
- **Interest chips.** Perplexity Discover's "Make it yours" chips and Vercel's filter pills give a one-tap way to narrow the feed.
- **Warm neutral background.** Anthropic News uses a warm off-white instead of stark white; it reads calmer for long sessions and matches the RocNews brand (warm off-white, charcoal, green).

## What makes sites feel messy (avoid)

- Cookie banners covering a third of the screen (The Verge, Particle, Anthropic, Ground News). RocNews sets no tracking cookies, so it needs no banner.
- Ad slots and empty ad placeholders above the news (AP, Inc42).
- Full-width hero images that push all news below the fold (The Verge, 404 Media).
- Full-screen sign-up gates with no preview of the product (daily.dev).
- Many typefaces and colours competing (Inc42, Techmeme's dense blue-on-white).

## Resulting design rules

1. App shell: 60 px top bar (wordmark, search, alerts bell, account); desktop left sidebar with sections; mobile bottom tab bar (Home, Act now, Search, Alerts, You).
2. Lists over cards for news; cards only for programmes and settings groups.
3. Every item shows: category glyph, headline, one-line summary, source + count, time (mono), and signal labels.
4. One accent colour (RocNews green) for actions and "live"; amber for deadlines; red only for security and errors.
5. Icons: one hand-drawn SVG set on a 24 px grid, 1.75 px rounded strokes. Motion is small and meaningful (bell swings for a new alert, bookmark fills, the live dot pulses, a tab icon lifts when selected), 150–300 ms, and disabled under `prefers-reduced-motion`.
6. No banners, no ads, no pop-ups; the install prompt and notification permission are asked only after the reader taps a button.
