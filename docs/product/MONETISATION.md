# RocNews — Monetisation

## Decision (owner, 2026-12-11)

The owner chose a **paid-only** model for the IT-only relaunch:

- **$1/month** (optional $10/year plan), sold through **Dodo Payments** as merchant of record. Dodo is the legal seller, so it collects and pays sales tax/VAT/GST and issues invoices; the owner (an individual in India, no company or GST registration) receives payouts.
- Everything except the sales, pricing, about, methodology and legal pages needs an active subscription once `PAYWALL_ENABLED=true`. Staff accounts always have access.
- One active device per account, 5 device switches per 30 days.
- Built: checkout, customer portal, signed webhooks, billing page, refund policy (`/refunds`), Terms §6–7. Not yet tested against a real Dodo account (`docs/operations/BILLING-AND-ALERTS.md`).

This replaces the earlier proposal below ("RocNews Pro" alongside free access), which is kept for reference. Two earlier principles change: news access is now paid (principle 2 and the "not recommended" line below no longer apply), and Razorpay/Stripe are replaced by Dodo.

**Changed 2026-12-24:** every new account reads everything free for 7 days, in India too, with no card and no payment page (`lib/billing/trial.js`, `freeDays()` in `lib/billing/access.js`). Accounts made earlier without paying get their 7 days from that date. Subscribing by card during the free days charges only when they end. The yearly plan comes chosen, because fees take almost half of a $1 payment.

### What a $1 payment is worth after fees

Dodo's published rates (checked 2026-12-11 at https://dodopayments.com/pricing; confirm before launch): **4% + $0.40** per payment, **+0.5%** for subscriptions, **+1.5%** for cards issued outside the US, **$1 per refund**, $30 per dispute.

| Plan | Price | Fees (US card) | Fees (non-US card) | Owner receives (about) |
|---|---|---|---|---|
| Monthly | $1.00 | $0.445 | $0.46 | **$0.54–0.56** per month |
| Yearly | $10.00 | $0.85 | $1.00 | **$9.00–9.15** per year |

- On the monthly plan almost half of every payment is fees. The yearly plan keeps about 91%, so it is worth offering and highlighting.
- A refund costs $1 on top of returning the $1, so each refunded monthly payment loses about $1.45. The refund policy (`/refunds`) is generous on purpose (trust), but watch the refund rate; the owner may tighten it (for example, refunds only for billing errors or within 48 hours) after legal review.
- Payout fees are listed inconsistently on Dodo's site (free in the table, $5 in the FAQ); ask Dodo support.
- Break-even example: about $45/month of fixed costs (Vercel Pro $20 + Supabase Pro $25, no AI) needs roughly **85 monthly subscribers**, or about **60 yearly subscribers**.

## Earlier proposal (for reference)

### Principles
1. **Ranking is never for sale.** Sponsored items are always labelled and never ranked by payment.
2. **Verification is never paywalled.** Evidence, sources and status are free for everyone.
3. **No selling or sharing of personal data; no third-party ad trackers.**

### Options, in recommended order

| # | Option | What users get / what is sold | Fit | Notes |
|---|---|---|---|---|
| 1 | **RocNews Pro** (individual), about ₹249–399/month or $5–8 | Higher Ask quota, real-time alerts (push/email), unlimited tracker and collections, custom reminder schedules, ICS calendar export, eligibility filters | High: matches the "act before you miss it" promise | Also funds Ask, the cost that scales with users |
| 2 | **Founder / team plan**, about ₹999–2,999/month | Shared opportunity pipeline, notes, assignees, team digest | High for the founder persona | Builds on the existing tracker |
| 3 | **Ecosystem partnerships** | White-label opportunity feed or digest for incubators, universities and startup missions; co-branded Kerala/India programme hubs | Medium-high | Uses RocNews's own verified opportunity data |
| 4 | **Labelled sponsorships** | Clearly marked slots in the daily brief or email digest; a "Featured" listing for programmes that RocNews has already verified | Medium | Must stay visually distinct and outside ranking |
| 5 | **Verified-opportunity data API** | Licensed access to structured opportunity data | Medium (later) | Only RocNews's own data, never publisher content |

Not recommended: paywalling news access (content is publisher-linked), undisclosed affiliate links, display ad networks.

### Before charging anyone
- Move to Vercel Pro (the Hobby plan is non-commercial).
- **Re-check publisher feed terms:** several allow personal or non-commercial use only. Commercial use may need licences, or those sources may need to be removed.
- ~~Payment provider (Razorpay for India; Stripe internationally), GST registration and invoicing, refund policy, Terms update.~~ Done differently: Dodo Payments as merchant of record handles tax and invoicing; refund policy and Terms are written (drafts, need legal review).

### Illustrative economics
At 10k MAU with 2% Pro conversion at ₹299: about 200 subscribers ≈ ₹60k/month (about $700). Compare roughly $300–400/month in infrastructure plus enrichment (COSTS-AND-SCALING.md).
Ask must be quota-limited on the free tier for the numbers to work.
