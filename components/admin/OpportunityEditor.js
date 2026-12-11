import { saveOpportunity } from '@/app/actions/admin';
import { MANUAL_STATUSES, TYPE_LABELS } from '@/lib/opportunities/status';
import { ActionForm, SubmitButton } from '@/components/ui/Forms';

function T({ name, label, value, rows = 3, help }) {
  return (
    <label className="flex flex-col gap-1">
      {label}
      <textarea name={name} defaultValue={value || ''} rows={rows} />
      {help && <span className="text-[12px] font-normal text-muted">{help}</span>}
    </label>
  );
}
function I({ name, label, value, help, ...rest }) {
  return (
    <label className="flex flex-col gap-1">
      {label}
      <input name={name} defaultValue={value ?? ''} {...rest} />
      {help && <span className="text-[12px] font-normal text-muted">{help}</span>}
    </label>
  );
}
const iso = (d) => (d ? new Date(d).toISOString().replace('.000Z', 'Z') : '');

/** Create/edit form for an opportunity. `o` is null for a new listing. */
export default function OpportunityEditor({ o }) {
  const deadlines = [...(o?.deadlines || []), {}, {}, {}].slice(0, Math.max(3, (o?.deadlines?.length || 0) + 2));
  return (
    <ActionForm action={saveOpportunity.bind(null, o?.id || null)} className="space-y-8">
      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-2 text-[16px] font-extrabold">Basics</legend>
        <I name="name" label="Programme name *" value={o?.name} required maxLength={200} />
        <I name="organisation" label="Organisation *" value={o?.organisation} required maxLength={200} />
        <I name="official_url" label="Official page URL *" value={o?.official_url} required type="url" help="The organisation’s own page. Status is verified against it." />
        <I name="application_url" label="Application URL" value={o?.application_url} type="url" />
        <label className="flex flex-col gap-1">Type *
          <select name="type" defaultValue={o?.type || 'accelerator'}>
            {Object.entries(TYPE_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </label>
        <I name="tags" label="Tags (comma-separated)" value={o?.tags?.join(', ')} />
        <div className="sm:col-span-2"><T name="summary" label="Summary" value={o?.summary} rows={2} /></div>
      </fieldset>

      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-2 text-[16px] font-extrabold">Status & dates</legend>
        <label className="flex flex-col gap-1">Verified status
          <select name="manual_status" defaultValue={o?.manual_status || 'UNKNOWN'}>
            {MANUAL_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <span className="text-[12px] font-normal text-muted">What the official page says. Readers see a status computed from this plus the dates below (passed deadlines → CLOSED).</span>
        </label>
        <I name="status_note" label="Status note (shown to readers)" value={o?.status_note} maxLength={1000} />
        <I name="status_reason" label="Reason for status change (timeline)" help="Recorded in the public status timeline if the status changes." maxLength={500} />
        <I name="status_source_url" label="Source for status change" type="url" />
        <I name="opens_at" label="Opens at (ISO 8601 with timezone)" value={iso(o?.opens_at)} placeholder="2027-01-05T09:00:00+05:30" />
        <label className="flex items-center gap-2 pt-6"><input type="checkbox" name="is_rolling" defaultChecked={Boolean(o?.is_rolling)} /> Rolling applications</label>
        <div className="sm:col-span-2">
          <div className="mb-1 text-sm font-medium text-ink-2">Deadlines</div>
          <div className="space-y-2">
            {deadlines.map((d, i) => (
              <div key={i} className="grid gap-2 sm:grid-cols-[1fr_1.4fr_1fr]">
                <input name="deadline_label" defaultValue={d.label || ''} placeholder="Label (e.g. Cut-off 1)" aria-label="Deadline label" />
                <input name="deadline_due" defaultValue={iso(d.due_at)} placeholder="2027-01-15T23:59:00+05:30" aria-label="Deadline (ISO 8601 with timezone)" />
                <input name="deadline_tz" defaultValue={d.timezone || ''} placeholder="Display timezone, e.g. Asia/Kolkata" aria-label="Display timezone" />
              </div>
            ))}
          </div>
          <p className="mt-1 text-[12px] text-muted">Leave a row empty to remove it. Times must include an offset (Z or ±HH:MM).</p>
        </div>
      </fieldset>

      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-2 text-[16px] font-extrabold">Benefits</legend>
        <I name="benefit_value_text" label="Value (as stated)" value={o?.benefit_value_text} placeholder="Up to $100,000 in credits" />
        <I name="benefit_value_usd" label="Approx. value in USD (for sorting)" value={o?.benefit_value_usd} type="number" min="0" step="1" />
        <I name="duration_text" label="Duration" value={o?.duration_text} />
        <div className="sm:col-span-2"><T name="benefits" label="What participants get" value={o?.benefits} /></div>
      </fieldset>

      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-2 text-[16px] font-extrabold">Eligibility</legend>
        <label className="flex flex-col gap-1">Indian applicants
          <select name="india_eligible" defaultValue={o?.india_eligible || 'unknown'}>
            <option value="yes">Eligible</option>
            <option value="partial">Conditional</option>
            <option value="no">Not eligible</option>
            <option value="unknown">Not stated</option>
          </select>
        </label>
        <label className="flex items-center gap-2 pt-6"><input type="checkbox" name="kerala_specific" defaultChecked={Boolean(o?.kerala_specific)} /> Kerala-specific</label>
        <I name="geographic_eligibility" label="Geography" value={o?.geographic_eligibility} />
        <I name="company_age_max_years" label="Max company age (years)" value={o?.company_age_max_years} type="number" min="0" />
        <T name="funding_requirements" label="Funding requirements" value={o?.funding_requirements} rows={2} />
        <T name="revenue_requirements" label="Revenue requirements" value={o?.revenue_requirements} rows={2} />
        <T name="team_requirements" label="Team requirements" value={o?.team_requirements} rows={2} />
        <T name="industry_restrictions" label="Industry restrictions" value={o?.industry_restrictions} rows={2} />
      </fieldset>

      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-2 text-[16px] font-extrabold">Applying</legend>
        <T name="how_to_apply" label="How to apply" value={o?.how_to_apply} />
        <T name="required_documents" label="Required documents" value={o?.required_documents} />
        <div className="sm:col-span-2"><T name="terms_restrictions" label="Terms & restrictions" value={o?.terms_restrictions} /></div>
      </fieldset>

      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-2 text-[16px] font-extrabold">Verification & publishing</legend>
        <label className="flex flex-col gap-1">Confidence
          <select name="confidence" defaultValue={o?.confidence || 'low'}>
            <option value="high">High — every field checked on the official page</option>
            <option value="medium">Medium — key facts checked</option>
            <option value="low">Low — partially verified</option>
          </select>
        </label>
        <label className="flex flex-col gap-1">Listing
          <select name="editorial_status" defaultValue={o?.editorial_status || 'draft'}>
            <option value="draft">Draft (hidden)</option>
            <option value="published">Published</option>
            <option value="archived">Archived</option>
          </select>
        </label>
        <div className="sm:col-span-2"><T name="verification_notes" label="Verification notes (shown to readers)" value={o?.verification_notes} rows={2} /></div>
        <I name="change_summary" label="Change summary (version history)" maxLength={500} />
        <label className="flex items-center gap-2 pt-6"><input type="checkbox" name="mark_verified" /> I verified this against the official page today</label>
      </fieldset>

      <SubmitButton>{o ? 'Save changes' : 'Create opportunity'}</SubmitButton>
    </ActionForm>
  );
}
