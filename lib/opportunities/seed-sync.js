import { OPPORTUNITIES, VERIFIED_AT } from '../../db/seed/opportunities.js';

/**
 * The built-in programme list (db/seed/opportunities.js) written into the
 * database. Shared by `npm run db:seed` (adds and updates every programme) and
 * the news fetch (adds programmes a deploy brought in, so a new "Act now"
 * entry goes live without anyone running the seed).
 */

/** The opportunities row for one built-in programme. Drafts stay hidden until an editor verifies them. */
export function opportunityRow(o) {
  const isDraft = Boolean(o.draft);
  const verifiedAt = o.verified_at ?? VERIFIED_AT;
  return {
    slug: o.slug,
    name: o.name,
    organisation: o.organisation,
    official_url: o.official_url,
    application_url: o.application_url ?? null,
    type: o.type,
    summary: o.summary ?? null,
    benefits: o.benefits ?? null,
    benefit_value_usd: o.benefit_value_usd ?? null,
    benefit_value_text: o.benefit_value_text ?? null,
    duration_text: o.duration_text ?? null,
    is_rolling: Boolean(o.is_rolling),
    manual_status: o.manual_status ?? 'UNKNOWN',
    status_note: o.status_note ?? null,
    geographic_eligibility: o.geographic_eligibility ?? null,
    countries: o.countries ?? [],
    india_eligible: o.india_eligible ?? 'unknown',
    kerala_specific: Boolean(o.kerala_specific),
    company_age_max_years: o.company_age_max_years ?? null,
    funding_requirements: o.funding_requirements ?? null,
    revenue_requirements: o.revenue_requirements ?? null,
    team_requirements: o.team_requirements ?? null,
    industry_restrictions: o.industry_restrictions ?? null,
    required_documents: o.required_documents ?? null,
    terms_restrictions: o.terms_restrictions ?? null,
    how_to_apply: o.how_to_apply ?? null,
    last_verified_at: isDraft ? null : verifiedAt,
    confidence: isDraft ? 'low' : o.confidence ?? 'medium',
    verification_notes: isDraft ? null : (o.verification_notes ?? `Facts taken from the official programme page on ${verifiedAt.slice(0, 10)}.`),
    needs_review: isDraft,
    review_reason: o.review_reason ?? null,
    editorial_status: isDraft ? 'draft' : 'published',
    tags: o.tags ?? [],
  };
}

/**
 * Inserts a built-in programme that is not in the database yet, with its
 * deadlines, status history and first version.
 * @param {import('postgres').Sql} tx
 * @returns {Promise<string>} the new id
 */
export async function insertOpportunity(tx, o) {
  const row = opportunityRow(o);
  const verifiedAt = o.verified_at ?? VERIFIED_AT;
  const [{ id }] = await tx`insert into opportunities ${tx(row)} returning id`;
  for (const d of o.deadlines || []) {
    await tx`insert into opportunity_deadlines (opportunity_id, label, due_at, timezone, notes)
             values (${id}, ${d.label}, ${d.due_at}, ${d.timezone ?? null}, ${d.notes ?? null})`;
  }
  for (const h of o.history || []) {
    await tx`insert into opportunity_status_history (opportunity_id, from_status, to_status, reason, source_url, changed_at)
             values (${id}, null, ${h.to}, ${h.reason}, ${o.official_url}, ${verifiedAt})`;
  }
  await tx`insert into opportunity_versions (opportunity_id, version, snapshot, change_summary)
           values (${id}, 1, ${tx.json(row)}, ${o.versionNote ?? (o.draft ? 'Draft created from official URL (unverified).' : 'Initial verified record.')})`;
  return id;
}

/**
 * Called before a news fetch: adds built-in programmes the database does not
 * have yet. Only programmes added to the list after the first seed count (they
 * carry their own verified_at), so one an editor removed is not brought back.
 * Never changes or removes existing ones (editors may have updated them in the
 * admin panel). Costs one small read when nothing is new.
 * @param {import('postgres').Sql} sql
 * @returns {Promise<number>} how many were added
 */
export async function syncNewOpportunities(sql) {
  const have = new Set((await sql`select slug from opportunities`).map((r) => r.slug));
  const missing = OPPORTUNITIES.filter((o) => o.verified_at && o.verified_at > VERIFIED_AT && !have.has(o.slug));
  if (!missing.length) return 0;
  await sql.begin(async (tx) => {
    for (const o of missing) await insertOpportunity(tx, o);
  });
  return missing.length;
}
