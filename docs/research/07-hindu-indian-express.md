# 07 — The Hindu and The Indian Express: front-page study

Studied on 2026-12-11 by loading both home pages in a real browser at desktop
(1440 and 1920 px) and phone (Pixel 7) sizes and reading the computed styles. Only the
layout ideas were taken; no code, images, logos or text were copied.

## What both sites do

| | The Hindu (thehindu.com) | The Indian Express (indianexpress.com) |
|---|---|---|
| Page width | 1300 px container | 1300 px container |
| Headline font | Merriweather (serif, bold) | PT Serif |
| Section titles | Playfair Display, red ("Top News ›") | Serif, with a rule underneath |
| Interface font | Merriweather Sans | Roboto |
| Masthead | Date and menu on the left, centred wordmark, Login and a red Subscribe button on the right; section bar under it | Same idea, smaller wordmark |
| Front page | Three columns: a list of headlines on the left, the lead story in the middle (headline, standfirst, large picture), "Latest News" with times on the right | Left headline column, centre lead (headline, then standfirst, then the big picture), right rail |
| Phone | Logo, Subscribe and menu; section bar that scrolls sideways; red kicker, big serif headline, standfirst, full-width picture, then a stacked list | Same pattern |

## What RocNews took

- **Fonts:** Merriweather for headlines, Playfair Display for the wordmark and
  red section titles, Roboto for the interface (`app/layout.js`, `app/globals.css`).
- **Width:** both papers stop at 1300 px and leave empty strips on wider screens. The owner
  asked for the page to fill the screen (2026-12-12), so `.container-page` grows up to 1840 px
  (a 1920 px monitor) and wide screens get more columns instead: pictures in the left column
  of the front page, a Latest News column on story pages, two columns of stories in section
  feeds and three or four across in the tools, programmes and video grids.
- **Masthead** (`components/site/Header.js`): date and "Today's brief" on the
  left, centred RocNews wordmark with its line, Login and a red Subscribe on the
  right; the section bar shows for visitors too.
- **Front page** (`components/news/FrontHero.js`): lead story in the centre with
  a 16:9 picture and a row of three short headlines under it, a headline column
  on the left, "Latest News" with red times on the right. On phones the lead
  comes first, then the side stories with small square pictures, then Latest.
- **Section titles** (`.section-title`): red Playfair with a chevron link.
- Visitors see the same front page (headlines and pictures only); opening a
  story asks them to sign in.

## What RocNews kept of its own rules

Square corners, no pills, white background (see the design rules memory and
`04-design-research.md`); no ads, so the ad slots both papers use are not
reproduced.
