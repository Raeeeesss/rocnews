# RocNews: subscriptions, one-device rule and push alerts

How the paid product works and how to switch each part on. Nothing here is live
until its environment variables are set. Every step below is done by the owner
in the provider's dashboard; RocNews never creates accounts for you.

## 1. How access works

| Who | Can read news pages? |
|---|---|
| Visitor (not signed in), paywall on | No: sees the landing page, pricing and legal pages |
| Signed in, no subscription, paywall on | No: sent to Account → Billing to subscribe |
| Subscriber (active, or cancelled/past-due until the paid period ends) | Yes |
| Editor or admin | Yes, always (no subscription needed) |
| Anyone, paywall **off** (`PAYWALL_ENABLED` not `true`) | Yes (launch / testing mode) |

The check lives in `lib/access.js` (`requireReader` for pages, `readerAccessForApi`
for `/api/ask`, `/api/search` and push routes). The rule for "does this subscription
still give access" is in `lib/billing/access.js` and the identical SQL function
`subscription_grants_access` (migration 0005).

Subscriptions are written **only** from verified Dodo Payments webhooks, never from
the browser. The webhook handler (`lib/billing/webhook.js`) checks the Standard
Webhooks signature and a ±5 minute timestamp, records every event id once
(duplicates are ignored), ignores out-of-order events, and never lets a late event
from an old subscription replace a newer one that still gives access.

## 2. Dodo Payments setup (owner)

Dodo Payments is the **merchant of record**: it sells the subscription, collects
payment and handles sales tax/GST/VAT worldwide, then pays you out. This is why an
individual without a company or GST number can sell internationally.

1. Create an account at dodopayments.com and complete verification (identity, bank
   account for payouts). Start in **Test mode**.
2. Products → create a **Subscription** product: "RocNews Monthly", USD 1.00,
   billed monthly. Optional: "RocNews Yearly", USD 10.00, billed yearly
   (recommended: Dodo's fees are 4% + $0.40 per payment, +0.5% for subscriptions, +1.5% for non-US
   cards, so about $0.45 of every $1 payment goes to fees; on $10 yearly it is about $0.85–1.00.
   Each refund also costs $1. Rates checked 2026-12-11; see docs/product/MONETISATION.md).
3. Developer → API keys → create a key. Developer → Webhooks → add endpoint
   `https://<your-site>/api/billing/webhook`, select the `subscription.*` events
   (and optionally `payment.*`), and copy the signing secret (`whsec_…`).
4. In Vercel → Settings → Environment Variables (Production), add:

| Variable | Value |
|---|---|
| `DODO_PAYMENTS_API_KEY` | the API key |
| `DODO_PAYMENTS_WEBHOOK_KEY` | the webhook signing secret |
| `DODO_PAYMENTS_ENVIRONMENT` | `test_mode` (switch to `live_mode` with live keys later) |
| `DODO_PRODUCT_MONTHLY` | product id `pdt_…` of the monthly product |
| `DODO_PRODUCT_YEARLY` | optional, yearly product id |
| `PAYWALL_ENABLED` | leave `false` until step 6 |

5. Redeploy. Open `/subscribe` while signed in (the payment step): choose a plan
   and "Continue to payment" opens Dodo's hosted checkout. Pay with a Dodo **test
   card**. You return to `/subscribe?checkout=done`, which checks every 3 seconds
   for the webhook and then shows "Payment received" with a button to the set-up.
   A cancelled checkout returns to `/subscribe?checkout=cancelled`. Checkouts
   started before 2026-12-15 return to `/account/billing?checkout=done`, which now
   forwards to the same page. Check the `subscriptions` row exists.
6. Only after a full test purchase, cancellation (via "Manage subscription") and
   renewal work: set `PAYWALL_ENABLED=true` and redeploy. Grant yourself admin first
   (`npm run admin:grant`) so you can never lock yourself out.
7. Going live: create live-mode products and keys, replace the four Dodo variables,
   set `DODO_PAYMENTS_ENVIRONMENT=live_mode`, redeploy, and do one real $1 purchase.

**Test mode never unlocks the production site.** Dodo's test cards are public, so
on the production deployment (`VERCEL_ENV=production`) with
`DODO_PAYMENTS_ENVIRONMENT=test_mode`, checkout stays closed ("Subscriptions open
very soon") and the webhook answers 503 instead of applying events. Test purchases
work on local and preview deployments. For a deliberate test on production, set
`DODO_ALLOW_TEST_PAYMENTS=true`, redeploy, test, then remove it and redeploy.

**The way in, with the paywall on (2026-12-15):** account (`/signup`, email and
password only) → payment (`/subscribe`) → set-up (`/onboarding`: topics, Home
Screen, notifications) → news. Payment comes before the set-up so nothing stands
between a new account and the checkout; news pages send an unpaid reader to
`/subscribe` and a paid reader who has not finished the set-up to `/onboarding`.
These pages hide the section bar, tab bar, footer and seasonal scene.

The webhook must be registered at `https://www.rocnews.org/api/billing/webhook`
(with **www**): `rocnews.org` without www answers with a redirect, which payment
providers do not follow.

Not tested yet (no keys available during development): a real Dodo checkout and
real webhook deliveries. The signature check, event mapping and all database rules
are covered by automated tests with locally signed events.

### Price safety (checked 2026-12-12)

- The browser only sends a plan key (`monthly` or `yearly`). The server picks the
  Dodo product, so the amount charged is always the product's price; editing the
  page cannot change it.
- Checkout sessions set `allow_discount_code: false`.
- A subscription to any product other than `DODO_PRODUCT_MONTHLY` /
  `DODO_PRODUCT_YEARLY` is recorded in `billing_events` and never unlocks
  RocNews. When you replace a product, list the old id after the new one,
  separated by a comma, so existing subscribers keep access.
- Test mode products (2026-12-12): RocNews Monthly $1/month and RocNews Yearly
  $10/year, tax included. Live mode needs its own products, API key and webhook.

## 2b. Rupees in India: Cashfree Payments (owner decision, 16 Dec 2026)

Readers in India (Vercel's `x-vercel-ip-country: IN`) always pay in rupees
through Cashfree, by any method it offers (owner, 16 Dec 2026: no Dodo for
India, Dodo fees are higher); everyone else pays in dollars through Dodo.
Outside India, `/subscribe?pay=upi` opens the rupee step and `?pay=card` goes
back; in India `?pay=card` is ignored. Off until `CASHFREE_APP_ID` and
`CASHFREE_SECRET_KEY` are set.

**Paid ahead, never taken by itself.** Cashfree refused to switch on
Subscriptions (UPI AutoPay) for the account (16 Dec 2026, "business profile
does not comply with internal policy", no reason given), so the owner chose
one-time payments: **₹99 for a month** (`rnp_<user>_<time>`) or **₹999 for a
year** (`rny_…`); `rnpt_…` / `rnyt_…` add the 7 free trial days on a
first subscription. Each is one Cashfree order, by any method switched on for
the account (Payment Gateway → Settings → Payment Methods: UPI, cards, net
banking, wallets…), expiring after an hour.

- Stored as `status = 'cancelled'`, `cancel_at_period_end = true`, with
  `current_period_end` = order time + 1 month (same day next month) or 365
  days (+7 days with the trial), so access ends on that date by itself.
- **Paying again while still reading** (Account → Billing → *Pay for more
  time*, `/subscribe?pay=upi&renew=1`) adds the new month or year after the
  date already paid for: no day is lost. After it has ended, a payment counts
  from when it was made.
- Each payment counts once, however often it is applied (webhook, the way
  back, the status check): a marker row `cf_paid_<id>` in `billing_events`.
  A payment whose time is already over (a very late event) writes nothing. A
  reader still covered by a Dodo card subscription is sent to Billing instead
  of paying, and a payment that arrives anyway is logged
  (`billing.cashfree_paid_not_counted`) for a manual refund.
- **Reminders**: the `renewal_reminders` job (hourly) writes an in-app
  notification 3 days before the end and again on the last day
  (`renew:<payment id>:3d|1d`, so once each per payment); the push job sends
  it to the reader's phone. It links to the renewal page.
- Rows have `provider = 'cashfree'`, which needs **migration 0010** (run it in
  the Supabase SQL editor before adding the keys to Vercel).
- Webhook `https://<domain>/api/billing/cashfree`, checked with the secret key
  or the endpoint's own secret (`CASHFREE_WEBHOOK_SECRET`) (HMAC of timestamp
  + body). Each event is only a nudge: the order is fetched from Cashfree and
  that state is applied. The payment step also checks with Cashfree when the
  reader comes back (`?cf=<id>`), and waits for **that payment** (not just for
  reading access, which a renewing reader already has).
- Cashfree sends the reader back with a **POST** from its own site, which
  carries no sign-in cookie, so the return address is
  `/api/billing/cashfree/return`; it forwards (303) to
  `/subscribe?checkout=done&cf=<id>`. An order whose every try failed shows
  "Payment didn't go through" with Try again, instead of waiting.
- `CASHFREE_PLANS` (used while AutoPay was awaited) is no longer read: both
  plans are open whenever the keys are set. It can be deleted from Vercel.
- Only ids, statuses and amounts of events are stored; the mobile number the
  reader types goes to Cashfree only.
- Production refuses sandbox keys unless `CASHFREE_ALLOW_TEST_PAYMENTS=true`.
- Cashfree is a payment gateway, not a merchant of record: RocNews is the
  seller for rupee payments (GST is the owner's to check with a CA).
- Sandbox test UPI IDs: `testsuccess@gocash` (pays) and `testfailure@gocash`.

## 3. One device per account

- Signing in creates a device record and a signed, httpOnly `rn_device` cookie.
- Signing in on another device signs the previous one out (its pages redirect to
  sign-in with an explanation; its push subscription is deleted).
- Signing out and back in on the **same** browser is not a switch.
- Limit: 5 new devices in any rolling 30 days. On the limit the sign-in is undone
  and the reader is told the date of the next free switch.
- Editors and admins are exempt. `DEVICE_LIMIT=off` disables the rule (testing only).
- Readers see their devices and remaining switches on `/account`.

## 4. Push alerts

1. VAPID keys identify RocNews to browser push services. Generate once:
   `npx web-push generate-vapid-keys`. Keys for local use were generated into your
   local `.env` (not committed). Add the same three variables in Vercel:
   `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`,
   `VAPID_SUBJECT` (`https://<your-site>/contact` or `mailto:you@…`). Keep the
   private key secret; if it leaks, generate a new pair (readers must then turn
   alerts on again).
2. Readers turn alerts on per device at Preferences → "Alerts on this device"
   (Android/desktop Chrome, Edge, Firefox, Safari; iPhone/iPad only after "Add to
   Home Screen"). The owner confirmed delivery on a phone on 2026-12-14, so readers get no
   "Send a test" button.
3. What gets pushed (Preferences → Push alerts):
   - **Act-now only** (default): free credits, early access, betas, deadlines,
     breaking news, followed companies/topics and keyword matches.
   - **Important**: the above plus top stories (importance ≥ 57, roughly the top
     tenth, or breaking, or 3+ publishers) in the chosen categories.
   - **Everything**: every new story in the chosen categories, each as its own
     notification, one at a time (see 4).
   - **Off**.
4. Jobs: `notifications` creates the alerts, `push` sends them (both every minute
   via `/api/cron/tick`). Each story is its own notification, oldest first, one per
   reader per minute, so stories that arrive together still reach the phone one by
   one; when more are waiting, one extra goes out for every four waiting (a busy hour
   never falls behind). Alerts (keyword, act-now, breaking…) go out at once. A run
   with more than seven folds the rest into "N more new stories". If push last ran more than five minutes before (an hourly timer, or the timer was stopped), everything waiting goes out at once. Minutes with
   nothing new cost two small queries. Dead endpoints (404/410) are removed
   automatically.

## 5. Getting stories in near real time

Alerts are only as fast as the collector. `vercel.json` (Hobby plan) runs the tick
once a day. The GitHub workflow is meant to run every hour, but GitHub starts
scheduled workflows on a best-effort basis and in practice almost never started
this one (one run in 30 hours, checked 2026-12-12). The production timer is
therefore Supabase Cron, which comes with every Supabase plan:

```sql
-- Supabase → SQL editor. Keeps the cron secret in Vault, not in the job text.
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

select vault.create_secret('<CRON_SECRET value>', 'rocnews_cron_secret')
where not exists (select 1 from vault.secrets where name = 'rocnews_cron_secret');

select cron.schedule('rocnews-news', '* * * * *', $$
  select net.http_get(
    url := 'https://www.rocnews.org/api/cron/tick?background=1',
    headers := jsonb_build_object('Authorization', 'Bearer ' ||
      (select decrypted_secret from vault.decrypted_secrets where name = 'rocnews_cron_secret')),
    timeout_milliseconds := 10000);
$$);

-- The timer runs 1,440 times a day: keep its own history short.
select cron.schedule('rocnews-cron-cleanup', '17 3 * * *', $$
  delete from cron.job_run_details where end_time < now() - interval '2 days';
$$);

-- Once, when moving from the hourly timer: spread the sources over the hour.
update public.sources set next_fetch_at = now() + random() * make_interval(mins => greatest(fetch_interval_minutes, 60))
where is_active;
```

`?background=1` makes the endpoint answer 202 at once and run the due jobs after
the response (Next.js `after`), so pg_net's short timeout never cuts a run short.
Running `cron.schedule` again with the same name replaces the job. Remove it with
`select cron.unschedule('rocnews-news');`; check it with
`select * from cron.job_run_details order by start_time desc limit 5;` or Admin → Jobs.

Every minute (since 2026-12-15; hourly before, when each reader got that hour's
stories at once). Each tick fetches only the sources that are due, and their
fetch times are spread through the hour, so stories and their alerts arrive one by
one. Fetching is what costs server CPU, and Vercel Hobby pauses the site after 4
CPU-hours a month, so `MIN_FETCH_MINUTES` (default 60) keeps each source to about
one fetch an hour, as with the hourly timer; a minute with nothing due costs about
10 ms. An unchanged feed is not parsed again. On Vercel Pro set
`MIN_FETCH_MINUTES=0` for each source's own interval (10 to 15 minutes for the
busiest), so news arrives within minutes.
