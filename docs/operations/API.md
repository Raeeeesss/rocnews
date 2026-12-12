# RocNews — HTTP API & Server Actions

All endpoints are same-origin and served by the Next.js app. JSON responses; errors are `{ "error": "<message>" }`.

## Public endpoints

### `GET /api/health`
Liveness and ingest freshness. No secrets.
```json
{ "ok": true, "db": "ok", "last_ingest": "2026-12-11T05:10:02Z", "last_job": "2026-12-11T05:12:44Z", "ingest_stale": false }
```
`503` with `{ "ok": false, "db": "not_configured" | "error" }` when the database is unavailable. `ingest_stale` is true when no source has succeeded for 3 hours.

### `GET /api/search?q=<query>`
Full-text + trigram search across stories, opportunities, discoveries and topics. `q` is 2–200 characters. Rate limit: 60/min per IP (`429`).
```json
{ "query": "nvidia",
  "stories": [{ "slug": "…", "url": "/story/…", "headline": "…", "category": "ai", "published_at": "…", "verification": "corroborated" }],
  "opportunities": [{ "slug": "…", "url": "/opportunities/…", "name": "…", "organisation": "…", "status": "OPEN", "next_deadline_at": null }],
  "discoveries": [{ "kind": "model", "title": "…", "url": "https://…", "license": "apache-2.0" }],
  "entities": [{ "slug": "nvidia", "name": "Nvidia", "kind": "company", "url": "/topics/nvidia" }] }
```

### `POST /api/ask`
Body `{ "question": "<3–500 chars>" }`. Retrieval over RocNews data only; AI synthesis when configured.
Rate limit: 8/hour per IP anonymous, 30/hour per signed-in user (`429`).
```json
{ "mode": "ai" | "retrieval", "model": "gemini-4-hydrogen" | null,
  "answer": { "summary": "…", "facts": [{ "statement": "…", "citations": [1, 3] }], "inferences": [...], "uncertainties": [...], "missing": [...] } | null,
  "aiError": null | "AI synthesis is temporarily unavailable; showing retrieved sources.",
  "intent": { ... }, "retrievedAt": "…",
  "sources": [{ "n": 1, "type": "story", "title": "…", "href": "/story/…", "sourceUrl": "https://…", "publisher": "…", "date": "…", "status": null }] }
```
Every citation number refers to an entry in `sources`. Invalid citations are removed before the response is sent, and facts left with no valid citation are dropped.

### `POST /api/push/subscribe` · `DELETE /api/push/subscribe`
Saves (or removes) this browser's push subscription. Same-origin only (`403` otherwise); needs reading access (`401`/`402`-style errors from the reader gate);
`503` when VAPID keys are not set; rate limit 30 per 10 minutes per user. Body `{ "endpoint": "https://…", "keys": { "p256dh": "…", "auth": "…" } }`
(base64url keys; HTTPS endpoint only). Saving removes the reader's other endpoints, so only the active device gets alerts.

### `POST /api/push/test`
Sends a test alert to the reader's own device. Same-origin only; rate limit 5 per 10 minutes. `502` if the device cannot be reached.

### `POST /api/billing/webhook`
Called by Dodo Payments, not by browsers. Verifies the Standard Webhooks signature (`webhook-id`, `webhook-timestamp`, `webhook-signature`; ±5 minutes)
with `DODO_PAYMENTS_WEBHOOK_KEY`. `401` for a missing or bad signature, `413` above 512 KB, `503` when billing is not configured,
`500` on a processing error (so Dodo retries). Each webhook id is processed once.

## Protected endpoint

### `GET|POST /api/cron/<job>`
Header `Authorization: Bearer <CRON_SECRET>`; anything else returns `401`.
- `tick`: runs every due job within a time budget, then returns `{ ok, results: [{ job, status, summary }] }`.
- `<job>`: one of `ingest`, `notifications`, `enrich`, `opportunity_status`, `deadline_reminders`, `opportunity_monitor`, `push`, `daily_brief`, `email_digest`, `maintenance`. Returns `500` if the job failed and `404` for unknown names.

## Auth callbacks

`GET /auth/confirm?token_hash=…&type=…&next=/path` (or `?code=…`): Supabase email confirmation and password recovery.
Redirects to `next` (same-origin only) or to `/signin?error=link`.

## Server actions (used by the UI; not a public API)

| Module | Actions |
|---|---|
| `app/actions/auth.js` | `signUpAction`, `signInAction`, `signOutAction`, `claimDeviceAction`, `forgotPasswordAction`, `changePasswordAction` |
| `app/actions/billing.js` | `startCheckout` (creates a Dodo checkout link; refuses if the reader already has access), `openBillingPortal` |
| `app/actions/user.js` | `toggleBookmark`, `updateBookmarkNote`, `createCollection`, `deleteCollection`, `addToCollection`, `removeFromCollection`, `setTracking`, `toggleFollow`, `savePreferences`, `applyPreset`, `saveProfile`, `markNotificationRead`, `markAllNotificationsRead`, `deleteNotification`, `deleteAccount` |
| `app/actions/feedback.js` | `submitReport` |
| `app/actions/admin.js` | `updateSource`, `fetchSourceNow`, `setStoryStatus`, `editStory`, `mergeStory`, `saveOpportunity`, `dismissCandidate`, `acceptCandidate`, `resolveReport`, `setUserRole` (admin), `runJobNow` (admin) |

User actions return `{ ok: false, needsAuth: true }` when signed out. Staff actions check the role on every call and write `audit_logs`.

## Feeds for crawlers

`/robots.txt` (sitemap link; admin, API, account, personal and search pages disallowed), `/sitemap.xml` (sections, opportunities, and published stories from the last 30 days that carry an AI- or editor-written summary; extractive-only stories are `noindex` and left out), `/manifest.webmanifest`.
