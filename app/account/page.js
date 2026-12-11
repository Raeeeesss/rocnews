import { requireUser } from '@/lib/auth';
import { getProfile } from '@/lib/data/user';
import { authProvider } from '@/lib/env';
import { changePasswordAction } from '@/app/actions/auth';
import { saveProfile } from '@/app/actions/user';
import { formatDate } from '@/lib/format';
import DeleteAccountForm from '@/components/preferences/DeleteAccountForm';
import { ActionForm, SubmitButton } from '@/components/ui/Forms';
import { PageHeader, SectionHeader } from '@/components/ui/Primitives';

export const metadata = { title: 'Account', robots: { index: false } };

function Input({ name, label, defaultValue, ...rest }) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={name}>{label}</label>
      <input id={name} name={name} defaultValue={defaultValue ?? ''} {...rest} />
    </div>
  );
}

export default async function AccountPage() {
  const user = await requireUser('/account');
  const p = await getProfile(user.id);
  const local = authProvider() !== 'supabase';
  return (
    <>
      <PageHeader kicker="Account" title="Your account" description={`${p.email} · member since ${formatDate(p.created_at)}${p.role !== 'reader' ? ` · ${p.role}` : ''}`} />
      <div className="container-page max-w-2xl space-y-10 py-6">
        <section>
          <SectionHeader title="Profile" description="Optional. Used only to improve recommendations; never shown publicly." />
          <ActionForm action={saveProfile}>
            <Input name="display_name" label="Display name" defaultValue={p.display_name} maxLength={80} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Input name="country" label="Country (2-letter code)" defaultValue={p.country} maxLength={2} placeholder="IN" />
              <Input name="region" label="State / region" defaultValue={p.region} maxLength={80} placeholder="Kerala" />
              <Input name="career" label="Role" defaultValue={p.career} maxLength={80} placeholder="Founder, developer, student…" />
              <Input name="industry" label="Industry" defaultValue={p.industry} maxLength={80} />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="startup_stage">Startup stage</label>
              <select id="startup_stage" name="startup_stage" defaultValue={p.startup_stage || ''}>
                <option value="">Not specified</option>
                <option value="idea">Idea</option>
                <option value="pre-seed">Pre-seed</option>
                <option value="seed">Seed</option>
                <option value="series-a">Series A</option>
                <option value="growth">Growth</option>
                <option value="not-applicable">Not applicable</option>
              </select>
            </div>
            <SubmitButton>Save profile</SubmitButton>
          </ActionForm>
        </section>

        <section>
          <SectionHeader title="Password" />
          <ActionForm action={changePasswordAction} resetOnSuccess>
            {local && <Input name="current" label="Current password" type="password" autoComplete="current-password" required />}
            <Input name="password" label="New password (10+ characters)" type="password" autoComplete="new-password" minLength={10} required />
            <Input name="confirm" label="Repeat new password" type="password" autoComplete="new-password" minLength={10} required />
            <SubmitButton pendingLabel="Updating…">Change password</SubmitButton>
          </ActionForm>
        </section>

        <section>
          <SectionHeader title="Your data" />
          <p className="mb-4 text-[14px] text-muted">
            RocNews stores your email, preferences, bookmarks, collections, follows, tracked opportunities and notifications. Deleting your account removes all of it permanently. See the <a className="link" href="/privacy">privacy policy</a>.
          </p>
          <DeleteAccountForm />
        </section>
      </div>
    </>
  );
}
