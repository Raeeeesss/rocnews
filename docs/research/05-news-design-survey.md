# 05 — News design survey (2026-12-11)

The owner asked for a design that looks like a real news site, not an app: white page,
square pictures, no rounded corners, no pills or tinted labels, and a picture on every story.
Before redesigning, 33 news and tech-news pages were loaded in a headless browser
(desktop 1366 px) and their styles measured: background colour, image corner radius,
labels, image ratios, headline and body fonts.

## Sites measured

Technology sections of BBC, The Guardian, AP News, CNN, CNBC, Financial Times, Axios, Al Jazeera,
Semafor, Business Insider, The Hindu, Indian Express, Mint, Times of India, Hindustan Times,
The Verge, TechCrunch, Engadget, ZDNet, TechRadar, VentureBeat, 9to5Mac, Google News and the
Wikipedia main page, plus Dribbble and Pinterest searches for news-site designs for comparison.
Reuters, The New York Times, The Economist, Rest of World, Gadgets360 and The Washington Post
blocked automated loading (401/403 or connection errors) and are not in the numbers.

## What they have in common

| Element | What we measured | RocNews |
|---|---|---|
| Page background | White on nearly every news site | `#ffffff`, no dark mode |
| Picture corners | 0 px on most; 3–4 px at AP, CNN, Mint, ToI; 8–16 px only on Dribbble/Pinterest concepts and Google News | 0 px everywhere (global CSS rule) |
| Labels | Section and signal labels are plain uppercase/bold text (kickers), almost never pills | Green uppercase kicker, signals as coloured text separated by `|` |
| Picture ratio | Mostly 16:9; 3:2 at AP, The Verge, Al Jazeera | 16:9 for lead and cards, 3:2 for list thumbnails, 4:3 for small side thumbnails |
| Headlines | Serif at BBC, Guardian, Hindu, Indian Express, Mint, FT; sans at AP, CNN, CNBC, TechCrunch | Serif (Newsreader) headlines, sans (Libre Franklin) for labels and meta |
| Article body | 17–20 px, line height 1.4–1.8, 600–680 px wide; H1 34–55 px | 18 px serif, 1.6 line height, 680 px; H1 32–44 px |
| Section heads | Thick black rule with the section name in capitals (Indian Express, FT, Guardian) | 3 px black rule + uppercase title + “More” link |

## Layout patterns used

- **Front page** (BBC/Guardian lead block): lead story with a big picture, two pictured stories
  beside it, a “Latest” column with red times; then a row of four pictured stories.
- **Section blocks** (Indian Express, Hindustan Times): one pictured story and three headlines per section.
- **Lists** (9to5Mac, The Verge): headline and standfirst on the left, picture on the right.
- **Article** (CNBC, BBC): section breadcrumb, large serif headline, standfirst, meta line between
  thin rules, full-width picture with caption and credit, serif body, sources listed after.
- **Signed-out front page** (FT, NYT subscribe pages): what the product covers and how to sign in;
  no headlines are shown before sign-in.

## Pictures

Story pictures come from the publisher (feed image or og:image) when `SHOW_PUBLISHER_IMAGES=true`,
from an editor, or otherwise from 34 freely licensed Wikimedia Commons photos (3–4 per topic),
downloaded at 1600 px and credited at `/about/image-credits`. Unsplash and Openverse were tried
first and refused automated access.
