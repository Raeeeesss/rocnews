'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth';
import { getSql, withUser } from '@/lib/db';
import { PRESETS } from '@/lib/personalization/presets';
import {
  ALERT_LEVELS, INTEREST_OPTIONS, NOTIFY_KEYS, OPPORTUNITY_TYPE_OPTIONS, REGION_OPTIONS, parseKeywords,
} from '@/lib/personalization/options';
import { rateLimit } from '@/lib/security/rate-limit';

/**
 * Every mutation re-checks the session and runs inside withUser(), i.e. as the
 * Postgres `authenticated` role with auth.uid() = the user, so RLS policies are
 * the final authority over what can be read or changed.
 *
 * Quick toggles (bookmark, follow, track, add to collection) do not call
 * revalidatePath: in a Server Action it re-renders the whole page the reader is
 * on before the tap gets its answer (Home: ~60 database trips for one bookmark).
 * The buttons show the result themselves; the list pages (/bookmarks,
 * /following, /opportunities/tracker) refresh from the button when it is on them.
 */

const NEEDS_AUTH = { ok: false, needsAuth: true, error: 'Sign in to do that.' };
const ITEM_TYPES = ['story', 'opportunity', 'discovery'];
const uuid = z.uuid();

async function userOrNull() {
  return (await getCurrentUser()) || null;
}

async function itemExists(type, id) {
  const sql = getSql();
  if (type === 'story') return (await sql`select 1 from stories where id = ${id} and status = 'published'`).length > 0;
  if (type === 'opportunity') return (await sql`select 1 from opportunities where id = ${id} and editorial_status = 'published'`).length > 0;
  return (await sql`select 1 from discoveries where id = ${id} and status = 'published'`).length > 0;
}

// ── Bookmarks ──────────────────────────────────────────────────────────────
export async function toggleBookmark(itemType, itemId) {
  const user = await userOrNull();
  if (!user) return NEEDS_AUTH;
  if (!ITEM_TYPES.includes(itemType) || !uuid.safeParse(itemId).success) return { ok: false, error: 'Invalid item.' };
  if (!(await rateLimit(`bm:${user.id}`, { windowSeconds: 60, max: 60 }))) return { ok: false, error: 'Slow down a little.' };
  const saved = await withUser(user.id, async (tx) => {
    const del = await tx`delete from bookmarks where user_id = ${user.id} and item_type = ${itemType} and item_id = ${itemId} returning 1`;
    if (del.length) return false;
    if (!(await itemExists(itemType, itemId))) throw new Error('Item not found');
    await tx`insert into bookmarks (user_id, item_type, item_id) values (${user.id}, ${itemType}, ${itemId}) on conflict do nothing`;
    return true;
  });
  return { ok: true, saved };
}

export async function updateBookmarkNote(itemType, itemId, formData) {
  const user = await userOrNull();
  if (!user) return NEEDS_AUTH;
  const note = String(formData.get('note') || '').slice(0, 2000) || null;
  await withUser(user.id, (tx) => tx`update bookmarks set note = ${note} where user_id = ${user.id} and item_type = ${itemType} and item_id = ${itemId}`);
  revalidatePath('/bookmarks');
  return { ok: true };
}

// ── Collections ────────────────────────────────────────────────────────────
export async function createCollection(_prev, formData) {
  const user = await userOrNull();
  if (!user) return NEEDS_AUTH;
  const parsed = z.object({ name: z.string().trim().min(1, 'Give the collection a name.').max(80), description: z.string().trim().max(500).optional() }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const count = await withUser(user.id, async (tx) => {
    const [{ n }] = await tx`select count(*)::int as n from collections where user_id = ${user.id}`;
    if (n >= 100) return n;
    await tx`insert into collections (user_id, name, description) values (${user.id}, ${parsed.data.name}, ${parsed.data.description || null})`;
    return n;
  });
  if (count >= 100) return { ok: false, error: 'You have reached the limit of 100 collections.' };
  revalidatePath('/collections');
  return { ok: true, message: 'Collection created.' };
}

export async function deleteCollection(collectionId) {
  const user = await userOrNull();
  if (!user) return NEEDS_AUTH;
  if (!uuid.safeParse(collectionId).success) return { ok: false, error: 'Invalid collection.' };
  await withUser(user.id, (tx) => tx`delete from collections where id = ${collectionId}`);
  revalidatePath('/collections');
  return { ok: true };
}

export async function addToCollection(collectionId, itemType, itemId) {
  const user = await userOrNull();
  if (!user) return NEEDS_AUTH;
  if (!uuid.safeParse(collectionId).success || !ITEM_TYPES.includes(itemType) || !uuid.safeParse(itemId).success) return { ok: false, error: 'Invalid item.' };
  if (!(await itemExists(itemType, itemId))) return { ok: false, error: 'Item not found.' };
  // RLS rejects the insert if the collection belongs to someone else.
  await withUser(user.id, (tx) => tx`insert into collection_items (collection_id, item_type, item_id) values (${collectionId}, ${itemType}, ${itemId}) on conflict do nothing`);
  return { ok: true };
}

export async function removeFromCollection(collectionId, itemType, itemId) {
  const user = await userOrNull();
  if (!user) return NEEDS_AUTH;
  await withUser(user.id, (tx) => tx`delete from collection_items where collection_id = ${collectionId} and item_type = ${itemType} and item_id = ${itemId}`);
  revalidatePath(`/collections/${collectionId}`);
  return { ok: true };
}

// ── Opportunity tracking ───────────────────────────────────────────────────
const STAGES = ['interested', 'preparing', 'applied', 'accepted', 'rejected', 'withdrawn'];

export async function setTracking(opportunityId, formData) {
  const user = await userOrNull();
  if (!user) return NEEDS_AUTH;
  if (!uuid.safeParse(opportunityId).success) return { ok: false, error: 'Invalid opportunity.' };
  const stage = String(formData?.get?.('stage') || 'interested');
  if (stage === 'untrack') {
    await withUser(user.id, (tx) => tx`delete from opportunity_tracking where user_id = ${user.id} and opportunity_id = ${opportunityId}`);
  } else {
    if (!STAGES.includes(stage)) return { ok: false, error: 'Invalid stage.' };
    if (!(await itemExists('opportunity', opportunityId))) return { ok: false, error: 'Opportunity not found.' };
    const notes = formData?.get?.('notes') != null ? String(formData.get('notes')).slice(0, 4000) : undefined;
    await withUser(
      user.id,
      (tx) => tx`
        insert into opportunity_tracking (user_id, opportunity_id, stage, notes)
        values (${user.id}, ${opportunityId}, ${stage}, ${notes ?? null})
        on conflict (user_id, opportunity_id) do update set stage = excluded.stage,
          notes = coalesce(${notes ?? null}, opportunity_tracking.notes), updated_at = now()`,
    );
  }
  return { ok: true, stage };
}

// ── Follows ────────────────────────────────────────────────────────────────
export async function toggleFollow(entityId) {
  const user = await userOrNull();
  if (!user) return NEEDS_AUTH;
  if (!uuid.safeParse(entityId).success) return { ok: false, error: 'Invalid topic.' };
  const following = await withUser(user.id, async (tx) => {
    const del = await tx`delete from follows where user_id = ${user.id} and entity_id = ${entityId} returning 1`;
    if (del.length) return false;
    await tx`insert into follows (user_id, entity_id) values (${user.id}, ${entityId}) on conflict do nothing`;
    return true;
  });
  return { ok: true, following };
}

// ── Preferences & profile ──────────────────────────────────────────────────
const INTERESTS = INTEREST_OPTIONS.map(([k]) => k);
const OPP_TYPES = OPPORTUNITY_TYPE_OPTIONS.map(([k]) => k);

export async function savePreferences(_prev, formData) {
  const user = await userOrNull();
  if (!user) return NEEDS_AUTH;
  const pick = (key, allowed) => formData.getAll(key).map(String).filter((v) => allowed.includes(v));
  const freq = String(formData.get('notification_frequency') || 'daily');
  const reminder = formData.getAll('deadline_reminder_days').map(Number).filter((n) => [1, 3, 7, 14, 30].includes(n));
  const prefs = {
    interests: pick('interests', INTERESTS),
    regions: pick('regions', REGION_OPTIONS.map(([k]) => k)),
    opportunity_types: pick('opportunity_types', OPP_TYPES),
    india_eligible_only: formData.get('india_eligible_only') === 'on',
    notification_frequency: ['realtime', 'daily', 'weekly', 'off'].includes(freq) ? freq : 'daily',
    email_digest: formData.get('email_digest') === 'on',
    deadline_reminder_days: reminder.length ? [...new Set(reminder)].sort((a, b) => b - a) : [7, 1],
    notify: Object.fromEntries(NOTIFY_KEYS.map((k) => [k, formData.get(`notify_${k}`) === 'on'])),
    alert_level: ALERT_LEVELS.includes(String(formData.get('alert_level'))) ? String(formData.get('alert_level')) : 'everything',
    alert_categories: pick('alert_categories', INTERESTS),
    alert_keywords: parseKeywords(formData.get('alert_keywords')),
  };
  await withUser(user.id, async (tx) => {
    await tx`
      insert into user_preferences (user_id, interests, regions, opportunity_types, india_eligible_only, notification_frequency,
        email_digest, deadline_reminder_days, notify, alert_level, alert_categories, alert_keywords)
      values (${user.id}, ${prefs.interests}, ${prefs.regions}, ${prefs.opportunity_types}, ${prefs.india_eligible_only},
        ${prefs.notification_frequency}, ${prefs.email_digest}, ${prefs.deadline_reminder_days}, ${tx.json(prefs.notify)},
        ${prefs.alert_level}, ${prefs.alert_categories}, ${prefs.alert_keywords})
      on conflict (user_id) do update set interests = excluded.interests, regions = excluded.regions,
        opportunity_types = excluded.opportunity_types, india_eligible_only = excluded.india_eligible_only,
        notification_frequency = excluded.notification_frequency, email_digest = excluded.email_digest,
        deadline_reminder_days = excluded.deadline_reminder_days, notify = excluded.notify,
        alert_level = excluded.alert_level, alert_categories = excluded.alert_categories, alert_keywords = excluded.alert_keywords`;
    await tx`update profiles set onboarded = true where id = ${user.id}`;
  });
  revalidatePath('/', 'layout');
  return { ok: true, message: 'Preferences saved. Your For You feed has been updated.' };
}

export async function applyPreset(presetKey) {
  const user = await userOrNull();
  if (!user) return NEEDS_AUTH;
  const preset = PRESETS[presetKey];
  if (!preset) return { ok: false, error: 'Unknown preset.' };
  await withUser(user.id, async (tx) => {
    await tx`
      insert into user_preferences (user_id, preset, interests, regions, opportunity_types, india_eligible_only, alert_categories)
      values (${user.id}, ${presetKey}, ${preset.interests}, ${preset.regions}, ${preset.opportunityTypes}, ${preset.indiaEligibleOnly}, ${preset.interests})
      on conflict (user_id) do update set preset = excluded.preset, interests = excluded.interests, regions = excluded.regions,
        opportunity_types = excluded.opportunity_types, india_eligible_only = excluded.india_eligible_only,
        alert_categories = excluded.alert_categories`;
    await tx`update profiles set onboarded = true where id = ${user.id}`;
    if (preset.follow?.length) {
      await tx`
        insert into follows (user_id, entity_id)
        select ${user.id}, e.id from entities e where e.slug = any(${preset.follow})
        on conflict do nothing`;
    }
  });
  revalidatePath('/', 'layout');
  return { ok: true, message: `${preset.label} preset applied. You can fine-tune everything below.` };
}

export async function saveProfile(_prev, formData) {
  const user = await userOrNull();
  if (!user) return NEEDS_AUTH;
  const parsed = z
    .object({
      display_name: z.string().trim().max(80).optional(),
      country: z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/, 'Use a two-letter country code, e.g. IN.').optional().or(z.literal('')),
      region: z.string().trim().max(80).optional(),
      career: z.string().trim().max(80).optional(),
      industry: z.string().trim().max(80).optional(),
      startup_stage: z.enum(['', 'idea', 'pre-seed', 'seed', 'series-a', 'growth', 'not-applicable']).optional(),
    })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const d = parsed.data;
  await withUser(
    user.id,
    (tx) => tx`
      update profiles set display_name = ${d.display_name || null}, country = ${d.country || null}, region = ${d.region || null},
        career = ${d.career || null}, industry = ${d.industry || null}, startup_stage = ${d.startup_stage || null}
      where id = ${user.id}`,
  );
  revalidatePath('/account');
  return { ok: true, message: 'Profile saved.' };
}

// ── Notifications ──────────────────────────────────────────────────────────
export async function markNotificationRead(id) {
  const user = await userOrNull();
  if (!user) return NEEDS_AUTH;
  if (!uuid.safeParse(id).success) return { ok: false };
  await withUser(user.id, (tx) => tx`update notifications set read_at = now() where id = ${id} and read_at is null`);
  revalidatePath('/notifications');
  return { ok: true };
}

export async function markAllNotificationsRead() {
  const user = await userOrNull();
  if (!user) return NEEDS_AUTH;
  await withUser(user.id, (tx) => tx`update notifications set read_at = now() where user_id = ${user.id} and read_at is null`);
  revalidatePath('/notifications');
  return { ok: true };
}

export async function deleteNotification(id) {
  const user = await userOrNull();
  if (!user) return NEEDS_AUTH;
  if (!uuid.safeParse(id).success) return { ok: false };
  await withUser(user.id, (tx) => tx`delete from notifications where id = ${id}`);
  revalidatePath('/notifications');
  return { ok: true };
}

// ── Account deletion (GDPR / DPDP right to erasure) ────────────────────────
export async function deleteAccount(_prev, formData) {
  const user = await userOrNull();
  if (!user) return NEEDS_AUTH;
  if (String(formData.get('confirm') || '') !== 'DELETE') return { ok: false, error: 'Type DELETE to confirm.' };
  const sql = getSql();
  // A renewing subscription would keep charging after the account is gone.
  const [sub] = await sql`select status, cancel_at_period_end from subscriptions where user_id = ${user.id}`;
  if (sub && ['active', 'past_due', 'on_hold'].includes(sub.status) && !sub.cancel_at_period_end) {
    return { ok: false, error: 'Please cancel your subscription first (Account → Billing → Manage subscription), then delete your account.' };
  }
  // Profile rows cascade from auth.users; audit entry keeps no personal data.
  await sql`insert into audit_logs (actor_id, action, target_type, target_id) values (null, 'user.self_deleted', 'profile', ${user.id})`;
  await sql`delete from auth.users where id = ${user.id}`;
  const { signOutCurrent } = await import('@/lib/auth');
  await signOutCurrent().catch(() => {});
  return { ok: true, deleted: true };
}
