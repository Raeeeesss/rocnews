# Front page for visitors: design references (December 2026)

The owner rejected the first visitor page as plain. They asked for a first page
that explains RocNews with motion and still looks clean, designed from a large
set of real references rather than from scratch. This file records what was
collected, what was measured, which references shaped each part of the page,
and a prompt for Google Stitch.

The reference pictures themselves are not in this repository: they are other
designers' work, used only for study. Only the counts, titles and the gallery
pages they came from are listed here.

## What was collected

A headless browser (Playwright, ordinary desktop browser settings, signed out)
opened each gallery page, scrolled it, and saved every design preview at least
200 × 140 pixels. Avatars, logos and icons were skipped. Every preview was then
downloaded and reduced to a 480-pixel thumbnail for side-by-side review.

| Where | Pages | Designs |
| --- | --- | ---: |
| Dribbble, news design tags | news-website, news-portal, news-app, newspaper, newspaper-website, magazine-website, editorial-website, news-landing-page, news-web-design, media-website, blog-website, tech-news | 667 |
| Dribbble, first-screen and landing tags | hero-section, landing-page-design, saas-landing-page, ai-landing-page, news-aggregator, subscription-landing-page, newsletter-landing-page, animated-website, minimal-landing-page, editorial-landing-page | 475 |
| Pinterest | ideas/news-website-design (the owner's link) and a pin search for "news website design" | 24 |
| 99designs | inspiration/websites/news (the owner's link), magazine, blog, media | 78 |
| Behance | searches for news website and magazine website | 56 |
| Land-book | landing page gallery | 21 |
| **Total** | | **1,321** |

Plus the 33 real news sites measured for the reader pages
(`05-news-design-survey.md`).

Gaps, stated plainly:
- Webflow's news template list (the owner's link) loads its list in a way
  the collector could not read; it got no templates from it.
- Pinterest shows only about 15 pins per page to signed-out visitors.
- 99designs returned only the first page of each category.
- Awwwards and Lapa refused automated visits (HTTP 403), so they are not included.

## What was measured

Average brightness of every preview, sorted into light, middle and dark:

| Set | Light | Middle | Dark |
| --- | ---: | ---: | ---: |
| All 1,321 | 45% | 35% | 18% |
| News design sets | about 49% | | |
| First-screen and landing sets | 40% | | 28% |

The most common strong accent colours were red (28% of previews with an
accent), blue (23%), orange (15%) and indigo (12%). News designs lean to white
pages with black type and one accent, which matches the owner's rule (white
page, square corners, no pill labels) and the 33 measured news sites.

## Patterns, and the references they came from

Each number is the reference's place in the collected set; the title is the one
its designer gave it; "found on" is the gallery page where it appeared.

| Pattern | References |
| --- | --- |
| Giant display words filling the width, small text set into the gaps | 0796 "Fintra website" (Dribbble landing-page-design); 0860 "AI Financial Intelligence Website" (Dribbble saas-landing-page) |
| Headline split around a picture, picture inside the line of type | 0793 "OS ZA" fashion e-commerce (Dribbble landing-page-design); 0100 and 0097 "E-Magazine Website" (Dribbble news-portal) |
| Huge statement headline with a row of big numbers under it | 1022 "Real Estate Website Design" (Dribbble animated-website) |
| A moving strip of words between sections | 0374 "Yesterday - Blog Website Template" (Dribbble magazine-website) |
| Newspaper masthead: date line, thin rules, dense columns | 0033 and 0048 "News Website" (Dribbble news-website) |
| Serif and sans mixed in one headline, one word in the accent colour | 0001 "Article News Website Concept" (Dribbble news-website) |
| Display wordmark set very large | 0034 "News Daily Landing Page" (Dribbble news-website); 0152 "News Portal" (Dribbble news-portal) |
| Magazine grid with one large tile and smaller tiles around it | 1164 (Pinterest pin search) |
| Product shown through small interface drawings, not screenshots | 0803 "ORDI Focus Time" (Dribbble landing-page-design); 0126 "Deer news" (Dribbble news-portal) |
| Closing statement in giant type before the footer | 1173 "Alan Wang Personal Site" (99designs news) |

## What the page took from them

| Part of the page | Taken from | RocNews version |
| --- | --- | --- |
| Date line, live dot, thin rules | 0033, 0048 | "Live · Updated N mins ago" from the newest story in the database, and today's date |
| Giant split headline | 0796, 0860, 0001 | "Tech news / *before* you / miss it." in heavy sans with "before" in green serif italic; the words rise one after another |
| Picture inside the headline | 0793, 0100 | A square-cornered window that opens after the words land and cycles six section photos |
| Standfirst in the gap beside the last line | 0796 | The one-sentence promise, beside "miss it." on desktop, under it on phones |
| Row of big numbers | 1022 | Stories in the last 24 hours, sources checked and programmes open now, counted up from zero to the real figures from the database |
| Moving strip | 0374 | Names of the sources RocNews checks, read from the database: official newsrooms in large serif, publications in small capitals moving the other way |
| Interface drawings | 0803, 0126 | Four looping diagrams for Checked, Merged, Ranked and Alerted, drawn with grey bars instead of text, so no made-up headline ever appears |
| Big tile and smaller tiles | 1164 | Features grid: Act now (with the real count of open programmes), alerts, verification levels, daily brief, India, works as an app |
| Numbered index | 0034, 0152 | The nine sections as big numbered rows; pointing at a row wipes its photo into a frame; each row links to the section |
| Giant closing line | 1173 | "Don't miss *the next* one." sliding in from both sides as it scrolls into view |

### Second round (owner feedback, same day)

The owner found the first version too thin: too few features shown, source
names without logos, and no pictures of the product. Added:

| Part of the page | What it shows |
| --- | --- |
| Product scene under the hero | Real RocNews screens (front page in a browser frame, a story page in a phone frame), dated, with three floating cards drawn from grey bars: an alert, a "Corroborated" label and an Act now deadline bar |
| Source logos | Two moving rows (official newsrooms, publications) with each publisher's own site icon and its name under it, plus a note that the logos belong to their owners and do not mean endorsement |
| Screen tour | Eight real screens (front page, live feed, story, Act now, daily brief, company page, tools, search) in a browser frame; it advances by itself while on screen and stops when the visitor points at it or picks a screen |
| Sixteen features | Four groups of four (Never miss a thing, Know what is true, Make it yours, Find anything), each with a looping drawing like the "How it works" steps, which the owner liked |

Where the pictures come from:
- `npm run logos:fetch` (scripts/fetch-source-logos.mjs) downloads each
  publisher's own apple-touch-icon or site icon from its website, or the same
  icon through Google's favicon service when the site refuses, and saves a
  160-pixel PNG. 57 of 60 publishers have one; the other three are left out
  of the logo rows.
- `npm run screens:capture` (scripts/capture-screens.mjs) signs in as a reader
  on a running server and photographs the pages. Run the server with
  SHOW_PUBLISHER_IMAGES unset so story pictures are the freely licensed topic
  photos. The page prints the capture date next to the screens, because the
  headlines in them are from that day.
- The alert-settings and Ask screens are not in the tour: headless capture
  shows "notifications blocked" and "AI not configured" messages there, which
  would misdescribe the product. They are shown as drawings instead.

Left out on purpose:
- Dark first screens and dark sections (the owner wants a white page).
- Pills, rounded cards and rounded buttons, and words on a coloured block
  (0001 puts a red box behind a word; RocNews uses the colour on the word).
- Phone mockups with rounded corners.
- Made-up headlines, scores or "live" figures. Every number on the page comes
  from the database at the moment the page is shown, and the screens are real
  pictures with the date they were taken.

## Motion rules

- Every animation starts from its finished state: the code only says where
  something comes from. A browser that cannot run an animation shows the
  finished page.
- Visitors who ask their system for reduced motion get the finished page with
  no movement: the source names wrap instead of scrolling and the headline window
  shows one photo.
- Scroll reveals use the browser's scroll-driven animation where it exists
  (Chrome, Edge, Safari 26). Elsewhere the sections are simply there.
- No video and no animation library: the motion is CSS. The only scripts the
  page adds are the section index (which row is under the pointer) and the
  screen tour (which screen is showing).

## Prompt for Google Stitch

Paste this into Stitch to get a version to compare with, or to try changes
before they are built. Stitch output must still follow the rules above before
it goes into the product.

> Design a responsive landing page (desktop 1440 px and mobile 412 px) for
> RocNews, a paid technology-news service. Visitors are not signed in, so show
> no news headlines. Pure white background, near-black text #121212, one green
> accent #12683f, red #c0141b only for a small "Live" dot and separators.
> Square corners on everything: no rounded cards, buttons, images or pills, no
> labels on coloured or outlined backgrounds. Fonts: Libre Franklin ExtraBold
> for display type, Newsreader (serif, italic for accents) for headlines and the
> standfirst.
>
> 1. Header: centred serif wordmark "RocNews" with "News" in green; "Sign in"
> text link and a black rectangular "Create account" button on the right.
> 2. Hero: a thin date line ("● LIVE · Updated 4 mins ago" left, date right)
> over a full-width hairline. Then a giant three-line headline filling the
> width: "Tech news [small square photo window] / before you / miss it." with
> "before" in green serif italic and the second line indented. Beside the
> short third line, a 20 px serif standfirst: "Every important AI, app,
> developer and security story within minutes, plus the free credits, betas
> and startup programmes most people hear about after they close." Under a
> second hairline: a black "Create your account →" button, an outlined "Sign
> in" button, and three big numbers with small labels separated by thin
> vertical rules (stories in the last 24 hours, sources checked, programmes
> open now).
> 3. Under the hero, a large product picture: a square-cornered browser
> window showing the RocNews front page, a phone with a story page overlapping
> its right edge, and three small white cards floating over them (a push
> alert, a green "Corroborated" label, an "Act now" deadline bar).
> 4. A band between two black rules titled "75 sources, straight from the
> newsroom." with two rows of company logos moving in opposite directions,
> each logo with the company name under it: official newsrooms (OpenAI,
> Anthropic, Google, Apple, Microsoft, GitHub...) and publications (TechCrunch,
> The Verge, WIRED...).
> 5. "How RocNews works" with a 58 px heavy headline "From the newsroom to your
> phone in minutes." and four steps in a row: Checked, Merged, Ranked,
> Alerted. Each step has a light grey 4:3 panel with a simple diagram drawn
> from grey bars (a checklist of source names, three cards merging into one,
> rows reordering by importance, a notification dropping onto a lock screen),
> then a red step number, the step name and one sentence.
> 6. "Inside RocNews": a numbered list of eight screens on the left (front
> page, live feed, story page, Act now, daily brief, companies, tools, search)
> with a thin progress line under the active one, and the chosen screen in a
> large browser frame on the right.
> 7. "Sixteen ways RocNews keeps you ahead": four groups under heavy black
> rules (Never miss a thing, Know what is true, Make it yours, Find anything),
> four cards each, every card a light grey 4:3 panel with a small looping
> drawing made of grey bars, checkboxes, logos and icons, then a bold title
> and one sentence.
> 8. "What we cover": the nine sections (AI, Developers, Apps & Platforms,
> Devices, Security, Startups, Launches & Tools, Research, Tech Industry) as
> big numbered rows with one-line descriptions on the left, and a tall
> 4:5 photo frame on the right that shows the photo of the row being
> hovered.
> 9. Questions: two questions and answers in rows with thin rules.
> 10. A giant closing line across the page: "Don't miss / the next one." with
> "the next" in green serif italic, then the two buttons.
> Footer: thin black rule, wordmark, short columns of links (Trust, RocNews).
> Show the motion as notes: words rise one by one, the photo window opens and
> changes photo every few seconds, numbers count up, the names scroll, the
> diagrams loop, sections fade up as they scroll in.
