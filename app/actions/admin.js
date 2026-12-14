'use server';

import { revalidatePath } from 'next/cache';
import { refreshNews } from '@/lib/data/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { getCurrentUser, isStaff } from '@/lib/auth';
import { getSql } from '@/lib/db';
import { JOBS, runJob } from '@/lib/jobs/registry';
import { MANUAL_STATUSES } from '@/lib/opportunities/status';
import { retireImage } from '@/lib/ingestion/images';
import { relookupStoryImage } from '@/lib/ingestion/page-images';
import { upsertRegistry } from '@/lib/sources/registry-sync';
import { slugify } from '@/lib/text';
import { isSafeHttpUrl } from '@/lib/url';

/**
 * Staff operations run with the privileged connection AFTER an explicit role
 * check in every action (never rely on the page having been protected).
 * Every change is written to audit_logs.
 */

const DENIED = { ok: false, error: 'Not authorised.' };

async function staff() {
  const u = await getCurrentUser();
  return isStaff(u) ? u : null;
}
async function admin() {
  const u = await getCurrentUser();
  return u?.role === 'admin' ? u : null;
}
async function audit(sql, actor, action, targetType, targetId, details = {}) {
  await sql`insert into audit_logs (actor_id, action, target_type, target_id, details)
    values (${actor.id}, ${action}, ${targetType}, ${String(targetId)}, ${sql.json(details)})`;
}
const str = (fd, k, max = 5000) => {
  const v = fd.get(k);
  if (v == null) return null;
  const s = String(v).trim().slice(0, max);
  return s.length ? s : null;
};

// ── Sources ────────────────────────────────────────────────────────────────
export async function updateSource(sourceId, _prev, formData) {
  const user = await staff();
  if (!user) return DENIED;
  const parsed = z
    .object({ tier: z.coerce.number().int().min(1).max(4), interval: z.coerce.number().int().min(5).max(1440), active: z.enum(['on']).optional() })
    .safeParse({ tier: formData.get('tier'), interval: formData.get('interval'), active: formData.get('active') || undefined });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const sql = getSql();
  const [before] = await sql`select slug, tier, fetch_interval_minutes, is_active from sources where id = ${sourceId}`;
  if (!before) return { ok: false, error: 'Source not found.' };
  await sql`update sources set tier = ${parsed.data.tier}, fetch_interval_minutes = ${parsed.data.interval}, is_active = ${parsed.data.active === 'on'} where id = ${sourceId}`;
  await audit(sql, user, 'source.updated', 'source', sourceId, { before, after: parsed.data });
  revalidatePath('/admin/sources');
  return { ok: true, message: `Saved ${before.slug}.` };
}

export async function fetchSourceNow(sourceId) {
  const user = await staff();
  if (!user) return DENIED;
  const sql = getSql();
  const [s] = await sql`select slug from sources where id = ${sourceId}`;
  if (!s) return { ok: false, error: 'Source not found.' };
  const res = await runJob('ingest', { trigger: `admin:${user.id}`, params: { slugs: [s.slug] } });
  refreshNews();
  await audit(sql, user, 'source.fetch_now', 'source', sourceId, { status: res.status });
  revalidatePath('/admin/sources');
  const per = res.stats?.per_source?.[0];
  return res.status === 'succeeded'
    ? { ok: !per?.error, message: per?.error ? `Fetch failed: ${per.error}` : `Fetched ${per?.found ?? 0} items, ${per?.new ?? 0} new.` }
    : { ok: false, error: res.error || res.reason || 'Fetch did not run.' };
}

// ── Stories (editorial) ────────────────────────────────────────────────────
async function snapshotStory(sql, storyId, actor, note) {
  const [s] = await sql`select headline, dek, excerpt, what_happened, why_it_matters, who_affected, whats_next, limitations, category, regions, status, verification_status, correction_note from stories where id = ${storyId}`;
  if (!s) return;
  const [{ v }] = await sql`select coalesce(max(version), 0) + 1 as v from story_versions where story_id = ${storyId}`;
  await sql`insert into story_versions (story_id, version, snapshot, change_note, changed_by) values (${storyId}, ${v}, ${sql.json(s)}, ${note}, ${actor.id})`;
}

export async function setStoryStatus(storyId, status) {
  const user = await staff();
  if (!user) return DENIED;
  if (!['published', 'hidden', 'retracted', 'draft'].includes(status)) return { ok: false, error: 'Invalid status.' };
  const sql = getSql();
  await snapshotStory(sql, storyId, user, `status → ${status}`);
  const [s] = await sql`update stories set status = ${status} where id = ${storyId} returning slug`;
  if (!s) return { ok: false, error: 'Story not found.' };
  await sql`insert into editorial_reviews (item_type, item_id, action, reviewer_id) values ('story', ${storyId}, ${'status:' + status}, ${user.id})`;
  await audit(sql, user, 'story.status', 'story', storyId, { status });
  revalidatePath(`/story/${s.slug}`);
  revalidatePath('/admin/editorial');
  refreshNews();
  return { ok: true };
}

export async function editStory(storyId, _prev, formData) {
  const user = await staff();
  if (!user) return DENIED;
  const sql = getSql();
  const fields = {
    headline: str(formData, 'headline', 300),
    dek: str(formData, 'dek', 600),
    what_happened: str(formData, 'what_happened'),
    why_it_matters: str(formData, 'why_it_matters'),
    who_affected: str(formData, 'who_affected'),
    whats_next: str(formData, 'whats_next'),
    limitations: str(formData, 'limitations'),
    category: str(formData, 'category', 40),
  };
  if (!fields.headline) return { ok: false, error: 'Headline is required.' };
  const correction = str(formData, 'correction_note', 2000);
  const [cat] = await sql`select slug from categories where slug = ${fields.category}`;
  if (!cat) return { ok: false, error: 'Unknown category.' };
  await snapshotStory(sql, storyId, user, correction ? `correction: ${correction}` : 'editor edit');
  const [s] = await sql`
    update stories set headline = ${fields.headline}, dek = ${fields.dek}, what_happened = ${fields.what_happened},
      why_it_matters = ${fields.why_it_matters}, who_affected = ${fields.who_affected}, whats_next = ${fields.whats_next},
      limitations = ${fields.limitations}, category = ${fields.category}, summary_method = 'editor', needs_enrichment = false,
      correction_note = coalesce(${correction}, correction_note),
      corrected_at = case when ${correction}::text is not null then now() else corrected_at end,
      verification_status = case when ${correction}::text is not null then 'corrected' else verification_status end
    where id = ${storyId} returning slug`;
  if (!s) return { ok: false, error: 'Story not found.' };
  await audit(sql, user, correction ? 'story.corrected' : 'story.edited', 'story', storyId, { correction });
  revalidatePath(`/story/${s.slug}`);
  refreshNews();
  return { ok: true, message: correction ? 'Correction published and logged.' : 'Story updated.' };
}

/**
 * A story's picture (Admin → Editorial). intent:
 *  set    — use the picture at an https URL, with a credit (an editor's choice always shows)
 *  remove — show no picture and stop looking for one
 *  lookup — look on the publisher's article page again now
 */
export async function setStoryImage(storyId, _prev, formData) {
  const user = await staff();
  if (!user) return DENIED;
  const sql = getSql();
  const intent = str(formData, 'intent', 10);
  const [story] = await sql`select slug, image_url from stories where id = ${storyId}`;
  if (!story) return { ok: false, error: 'Story not found.' };
  let message;
  if (intent === 'set') {
    const url = str(formData, 'image_url', 1000);
    const credit = str(formData, 'image_credit', 120);
    if (!url || !isSafeHttpUrl(url) || !url.startsWith('https://')) return { ok: false, error: 'Use a full https:// address for the picture.' };
    if (!credit) return { ok: false, error: 'Add a credit (who owns the picture), for example “Apple” or “Photo: Jane Doe / CC BY 4.0”.' };
    await sql`update stories set image_url = ${url}, image_credit = ${credit}, image_kind = 'editor', image_tier = 1, image_checked_at = now() where id = ${storyId}`;
    message = 'Picture saved. It shows on the story everywhere.';
  } else if (intent === 'remove') {
    // A removed picture is not used on any other story either.
    if (story.image_url) await retireImage(sql, story.image_url, { fromStories: false });
    await sql`update stories set image_url = null, image_credit = null, image_kind = null, image_tier = null, image_checked_at = now() where id = ${storyId}`;
    message = 'Picture removed. The story now shows without a picture.';
  } else if (intent === 'lookup') {
    await sql`update stories set image_kind = null where id = ${storyId} and image_kind = 'editor'`;
    const r = await relookupStoryImage(storyId);
    message = r.found ? `Found a picture from ${r.publisher}.` : 'No picture of this story found that no other story uses. The story shows without a picture.';
  } else {
    return { ok: false, error: 'Unknown action.' };
  }
  await audit(sql, user, `story.image_${intent}`, 'story', storyId, { previous: story.image_url || null });
  revalidatePath(`/story/${story.slug}`);
  refreshNews();
  revalidatePath(`/admin/editorial/${storyId}`);
  revalidatePath('/');
  return { ok: true, message };
}

export async function mergeStory(storyId, _prev, formData) {
  const user = await staff();
  if (!user) return DENIED;
  const targetSlug = str(formData, 'target', 200)?.replace(/^.*\/story\//, '');
  const sql = getSql();
  const [target] = await sql`select id, slug from stories where slug = ${targetSlug} and status = 'published'`;
  if (!target || target.id === storyId) return { ok: false, error: 'Target story not found (use its slug or URL).' };
  await sql.begin(async (tx) => {
    await tx`update story_sources set story_id = ${target.id} where story_id = ${storyId}
      and raw_item_id not in (select raw_item_id from story_sources where story_id = ${target.id})`;
    await tx`delete from story_sources where story_id = ${storyId}`;
    await tx`update raw_items set story_id = ${target.id} where story_id = ${storyId}`;
    await tx`insert into story_entities (story_id, entity_id, salience) select ${target.id}, entity_id, salience from story_entities where story_id = ${storyId} on conflict do nothing`;
    await tx`update stories set status = 'merged', merged_into = ${target.id} where id = ${storyId}`;
    await tx`update stories set
      source_count = (select count(*) from story_sources where story_id = ${target.id}),
      publisher_count = (select count(distinct publisher) from story_sources where story_id = ${target.id}),
      last_source_at = greatest(last_source_at, (select max(coalesce(published_at, added_at)) from story_sources where story_id = ${target.id}))
      where id = ${target.id}`;
  });
  await audit(sql, user, 'story.merged', 'story', storyId, { into: target.id });
  revalidatePath('/admin/editorial');
  refreshNews();
  return { ok: true, message: `Merged into ${target.slug}.` };
}

// ── Opportunities ──────────────────────────────────────────────────────────
const OPP_TYPES = ['accelerator', 'incubator', 'grant', 'government_funding', 'fellowship', 'competition', 'hackathon', 'cloud_credits', 'ai_credits', 'saas_credits', 'discount', 'university', 'research_grant', 'corporate_program', 'scholarship', 'internship', 'other'];

async function snapshotOpportunity(sql, id, actor, summary) {
  const [o] = await sql`select * from opportunities where id = ${id}`;
  if (!o) return;
  delete o.search_tsv;
  const deadlines = await sql`select label, due_at, timezone, notes from opportunity_deadlines where opportunity_id = ${id} order by due_at`;
  const [{ v }] = await sql`select coalesce(max(version), 0) + 1 as v from opportunity_versions where opportunity_id = ${id}`;
  await sql`insert into opportunity_versions (opportunity_id, version, snapshot, change_summary, changed_by)
    values (${id}, ${v}, ${sql.json({ ...o, deadlines })}, ${summary}, ${actor.id})`;
}

export async function saveOpportunity(opportunityId, _prev, formData) {
  const user = await staff();
  if (!user) return DENIED;
  const sql = getSql();
  const name = str(formData, 'name', 200);
  const organisation = str(formData, 'organisation', 200);
  const officialUrl = str(formData, 'official_url', 1000);
  const applicationUrl = str(formData, 'application_url', 1000);
  const type = str(formData, 'type', 40);
  if (!name || !organisation) return { ok: false, error: 'Name and organisation are required.' };
  if (!officialUrl || !isSafeHttpUrl(officialUrl)) return { ok: false, error: 'An official http(s) URL is required.' };
  if (applicationUrl && !isSafeHttpUrl(applicationUrl)) return { ok: false, error: 'Application URL must be http(s).' };
  if (!OPP_TYPES.includes(type)) return { ok: false, error: 'Choose a type.' };
  const manual = str(formData, 'manual_status', 20) || 'UNKNOWN';
  if (!MANUAL_STATUSES.includes(manual)) return { ok: false, error: 'Invalid status.' };
  const india = str(formData, 'india_eligible', 10) || 'unknown';
  const confidence = str(formData, 'confidence', 10) || 'low';
  const editorial = str(formData, 'editorial_status', 12) || 'draft';
  const opensAt = str(formData, 'opens_at', 40);
  if (opensAt && !/([zZ]|[+-]\d{2}:\d{2})$/.test(opensAt)) return { ok: false, error: 'Opening date must include a timezone, e.g. 2027-01-01T09:00:00+05:30' };
  const value = str(formData, 'benefit_value_usd', 20);
  const fields = {
    name,
    organisation,
    official_url: officialUrl,
    application_url: applicationUrl,
    type,
    summary: str(formData, 'summary'),
    benefits: str(formData, 'benefits'),
    benefit_value_text: str(formData, 'benefit_value_text', 200),
    benefit_value_usd: value && !Number.isNaN(Number(value)) ? Number(value) : null,
    duration_text: str(formData, 'duration_text', 200),
    opens_at: opensAt ? new Date(opensAt) : null,
    is_rolling: formData.get('is_rolling') === 'on',
    manual_status: manual,
    status_note: str(formData, 'status_note', 1000),
    geographic_eligibility: str(formData, 'geographic_eligibility', 1000),
    india_eligible: ['yes', 'no', 'partial', 'unknown'].includes(india) ? india : 'unknown',
    kerala_specific: formData.get('kerala_specific') === 'on',
    company_age_max_years: formData.get('company_age_max_years') ? Number(formData.get('company_age_max_years')) || null : null,
    funding_requirements: str(formData, 'funding_requirements'),
    revenue_requirements: str(formData, 'revenue_requirements'),
    team_requirements: str(formData, 'team_requirements'),
    industry_restrictions: str(formData, 'industry_restrictions'),
    required_documents: str(formData, 'required_documents'),
    terms_restrictions: str(formData, 'terms_restrictions'),
    how_to_apply: str(formData, 'how_to_apply'),
    confidence: ['low', 'medium', 'high'].includes(confidence) ? confidence : 'low',
    verification_notes: str(formData, 'verification_notes'),
    editorial_status: ['draft', 'published', 'archived'].includes(editorial) ? editorial : 'draft',
    tags: (str(formData, 'tags', 500) || '').split(',').map((t) => t.trim().toLowerCase()).filter(Boolean).slice(0, 20),
  };
  if (fields.opens_at && Number.isNaN(fields.opens_at.getTime())) return { ok: false, error: 'Invalid opening date.' };
  const statusReason = str(formData, 'status_reason', 500);
  const statusSource = str(formData, 'status_source_url', 1000);
  if (statusSource && !isSafeHttpUrl(statusSource)) return { ok: false, error: 'Status source must be an http(s) URL.' };
  const markVerified = formData.get('mark_verified') === 'on';

  let id = opportunityId;
  let slug;
  if (!id) {
    slug = slugify(`${name}`).slice(0, 80) || `opportunity-${Date.now()}`;
    const [{ n }] = await sql`select count(*)::int as n from opportunities where slug like ${slug + '%'}`;
    if (n) slug = `${slug}-${n + 1}`;
    const [row] = await sql`insert into opportunities ${sql({ ...fields, slug, last_verified_at: markVerified ? new Date() : null, verified_by: markVerified ? user.id : null })} returning id`;
    id = row.id;
    await sql`insert into opportunity_status_history (opportunity_id, from_status, to_status, reason, source_url, changed_by)
      values (${id}, null, ${manual}, ${statusReason || 'Created'}, ${statusSource || officialUrl}, ${user.id})`;
    await audit(sql, user, 'opportunity.created', 'opportunity', id, { name });
  } else {
    const [before] = await sql`select slug, manual_status from opportunities where id = ${id}`;
    if (!before) return { ok: false, error: 'Opportunity not found.' };
    slug = before.slug;
    await snapshotOpportunity(sql, id, user, str(formData, 'change_summary', 500) || 'Editor update');
    await sql`update opportunities set ${sql(fields)} where id = ${id}`;
    if (markVerified) await sql`update opportunities set last_verified_at = now(), verified_by = ${user.id}, needs_review = false, review_reason = null where id = ${id}`;
    if (before.manual_status !== manual) {
      await sql`insert into opportunity_status_history (opportunity_id, from_status, to_status, reason, source_url, changed_by)
        values (${id}, ${before.manual_status}, ${manual}, ${statusReason || 'Editor update'}, ${statusSource}, ${user.id})`;
    }
    await audit(sql, user, 'opportunity.updated', 'opportunity', id, { manual_status: manual, verified: markVerified });
  }

  // Deadlines: replace the set with the submitted rows (label|ISO datetime|timezone).
  const labels = formData.getAll('deadline_label');
  const dues = formData.getAll('deadline_due');
  const tzs = formData.getAll('deadline_tz');
  const rows = [];
  for (let i = 0; i < dues.length; i++) {
    const due = String(dues[i] || '').trim();
    if (!due) continue;
    // Require an explicit offset so a deadline can never silently shift timezone.
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?([zZ]|[+-]\d{2}:\d{2})$/.test(due)) {
      return { ok: false, error: `Deadline "${due}" must be ISO 8601 with a timezone, e.g. 2027-01-15T23:59:00+05:30` };
    }
    const d = new Date(due);
    if (Number.isNaN(d.getTime())) return { ok: false, error: `Invalid deadline: ${due}` };
    rows.push({ opportunity_id: id, label: String(labels[i] || 'Application deadline').slice(0, 120), due_at: d, timezone: String(tzs[i] || '').slice(0, 60) || null });
  }
  await sql.begin(async (tx) => {
    await tx`delete from opportunity_deadlines where opportunity_id = ${id}`;
    if (rows.length) await tx`insert into opportunity_deadlines ${tx(rows)}`;
  });

  revalidatePath(`/opportunities/${slug}`);
  revalidatePath('/opportunities');
  revalidatePath('/admin/opportunities');
  if (!opportunityId) redirect(`/admin/opportunities/${id}`);
  return { ok: true, message: 'Saved.' };
}

export async function dismissCandidate(candidateId) {
  const user = await staff();
  if (!user) return DENIED;
  const sql = getSql();
  await sql`update opportunity_candidates set status = 'dismissed', reviewed_by = ${user.id}, reviewed_at = now() where id = ${candidateId}`;
  await audit(sql, user, 'candidate.dismissed', 'opportunity_candidate', candidateId);
  revalidatePath('/admin/opportunities');
  return { ok: true };
}

export async function acceptCandidate(candidateId) {
  const user = await staff();
  if (!user) return DENIED;
  const sql = getSql();
  const [c] = await sql`select * from opportunity_candidates where id = ${candidateId} and status = 'new'`;
  if (!c) return { ok: false, error: 'Candidate not found.' };
  let slug = slugify(c.title).slice(0, 80) || `opportunity-${Date.now()}`;
  const [{ n }] = await sql`select count(*)::int as n from opportunities where slug like ${slug + '%'}`;
  if (n) slug = `${slug}-${n + 1}`;
  const [o] = await sql`
    insert into opportunities (slug, name, organisation, official_url, type, summary, manual_status, editorial_status, confidence, verification_notes)
    values (${slug}, ${c.title.slice(0, 200)}, ${c.publisher || 'Unknown'}, ${c.url}, 'other',
      ${'Draft created from a news signal. Verify every field against the official programme page before publishing.'},
      'UNKNOWN', 'draft', 'low', ${`Source article: ${c.url}`})
    returning id`;
  await sql`insert into opportunity_status_history (opportunity_id, from_status, to_status, reason, source_url, changed_by)
    values (${o.id}, null, 'UNKNOWN', 'Created from candidate', ${c.url}, ${user.id})`;
  await sql`update opportunity_candidates set status = 'accepted', opportunity_id = ${o.id}, reviewed_by = ${user.id}, reviewed_at = now() where id = ${candidateId}`;
  await audit(sql, user, 'candidate.accepted', 'opportunity_candidate', candidateId, { opportunity: o.id });
  redirect(`/admin/opportunities/${o.id}`);
}

// ── Reports, users, jobs ───────────────────────────────────────────────────
export async function resolveReport(reportId, _prev, formData) {
  const user = await staff();
  if (!user) return DENIED;
  const status = str(formData, 'status', 20);
  if (!['triaged', 'resolved', 'rejected'].includes(status)) return { ok: false, error: 'Choose a status.' };
  const sql = getSql();
  await sql`update corrections_reports set status = ${status}, resolution_note = ${str(formData, 'resolution_note', 2000)},
    resolved_by = ${user.id}, resolved_at = case when ${status} in ('resolved', 'rejected') then now() else null end where id = ${reportId}`;
  await audit(sql, user, 'report.' + status, 'report', reportId);
  revalidatePath('/admin/reports');
  return { ok: true, message: 'Updated.' };
}

export async function setUserRole(userId, _prev, formData) {
  const actor = await admin();
  if (!actor) return DENIED;
  const role = str(formData, 'role', 10);
  if (!['reader', 'editor', 'admin'].includes(role)) return { ok: false, error: 'Invalid role.' };
  if (userId === actor.id && role !== 'admin') return { ok: false, error: 'You cannot remove your own admin role.' };
  const sql = getSql();
  const [before] = await sql`select role from profiles where id = ${userId}`;
  if (!before) return { ok: false, error: 'User not found.' };
  await sql`update profiles set role = ${role} where id = ${userId}`;
  await audit(sql, actor, 'user.role_changed', 'profile', userId, { from: before.role, to: role });
  revalidatePath('/admin/users');
  return { ok: true, message: `Role set to ${role}.` };
}

/** Adds RocNews's built-in sources the database lacks and refreshes the rest. Never deletes. */
export async function syncBuiltInSources() {
  const actor = await admin();
  if (!actor) return DENIED;
  const sql = getSql();
  const res = await sql.begin((tx) => upsertRegistry(tx));
  await audit(sql, actor, 'sources.registry_sync', 'source', 'registry', res);
  revalidatePath('/admin/sources');
  return { ok: true, message: res.added ? `Added ${res.added} new sources; ${res.updated} already there were refreshed. They are fetched on the next run.` : `All ${res.total} built-in sources are already here (refreshed).` };
}

export async function runJobNow(name) {
  const actor = await admin();
  if (!actor) return DENIED;
  if (!JOBS[name]) return { ok: false, error: 'Unknown job.' };
  const sql = getSql();
  const res = await runJob(name, { trigger: `admin:${actor.id}` });
  refreshNews();
  await audit(sql, actor, 'job.run', 'job', name, { status: res.status });
  revalidatePath('/admin/jobs');
  return res.status === 'succeeded' ? { ok: true, message: `${name} finished in ${res.ms} ms.` } : { ok: false, error: `${name}: ${res.error || res.reason || res.status}` };
}
