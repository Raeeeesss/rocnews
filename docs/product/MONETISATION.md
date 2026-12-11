# RocNews — Monetisation Proposal

_A proposal for the owner's decision. Implemented so far: `is_sponsored` columns on stories and opportunities, and a visible "Sponsored" label on sponsored opportunities. Scoring has no payment input. There is no admin UI yet to mark items as sponsored._

## Principles (non-negotiable)
1. **Ranking is never for sale.** Sponsored items are always labelled and never ranked by payment.
2. **Verification is never paywalled.** Evidence, sources and status are free for everyone.
3. **No selling or sharing of personal data; no third-party ad trackers.**

## Options, in recommended order

| # | Option | What users get / what is sold | Fit | Notes |
|---|---|---|---|---|
| 1 | **RocNews Pro** (individual), about ₹249–399/month or $5–8 | Higher Ask quota, real-time alerts (push/email), unlimited tracker and collections, custom reminder schedules, ICS calendar export, eligibility filters | High: matches the "act before you miss it" promise | Also funds Ask, the cost that scales with users |
| 2 | **Founder / team plan**, about ₹999–2,999/month | Shared opportunity pipeline, notes, assignees, team digest | High for the founder persona | Builds on the existing tracker |
| 3 | **Ecosystem partnerships** | White-label opportunity feed or digest for incubators, universities and startup missions; co-branded Kerala/India programme hubs | Medium-high | Uses RocNews's own verified opportunity data |
| 4 | **Labelled sponsorships** | Clearly marked slots in the daily brief or email digest; a "Featured" listing for programmes that RocNews has already verified | Medium | Must stay visually distinct and outside ranking |
| 5 | **Verified-opportunity data API** | Licensed access to structured opportunity data | Medium (later) | Only RocNews's own data, never publisher content |

Not recommended: paywalling news access (content is publisher-linked), undisclosed affiliate links, display ad networks.

## Before charging anyone
- Move to Vercel Pro (the Hobby plan is non-commercial).
- **Re-check publisher feed terms:** several allow personal or non-commercial use only. Commercial use may need licences, or those sources may need to be removed.
- Payment provider (Razorpay for India; Stripe internationally), GST registration and invoicing, refund policy, Terms update.

## Illustrative economics
At 10k MAU with 2% Pro conversion at ₹299: about 200 subscribers ≈ ₹60k/month (about $700). Compare roughly $300–400/month in infrastructure plus enrichment (COSTS-AND-SCALING.md).
Ask must be quota-limited on the free tier for the numbers to work.
