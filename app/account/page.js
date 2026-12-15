import Link from '@/components/ui/Link';
import { requireUser } from '@/lib/auth';
import { deviceBindingEnabled, deviceSummary, DEVICE_SWITCH_LIMIT, DEVICE_WINDOW_DAYS } from '@/lib/auth/devices';
import { getSubscription, grantsAccess } from '@/lib/billing/access';
import { getProfile } from '@/lib/data/user';
import { authProvider } from '@/lib/env';
import { changePasswordAction } from '@/app/actions/auth';
import { saveProfile } from '@/app/actions/user';
import { formatDate, timeAgo } from '@/lib/format';
import Icon from '@/components/ui/Icon';
import DeleteAccountForm from '@/components/preferences/DeleteAccountForm';
import { ActionForm, SubmitButton } from '@/components/ui/Forms';
import { PageHeader, SectionHeader } from '@/components/ui/Primitives';
import SideLayout, { AsideBox } from '@/components/ui/SideLayout';
import SideNav from '@/components/ui/SideNav';
import { ACCOUNT_LINKS } from '@/components/site/page-menus';
import OnThisPage from '@/components/ui/OnThisPage';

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
  const [p, sub, devices] = await Promise.all([
    getProfile(user.id),
    getSubscription(user.id),
    deviceBindingEnabled() ? deviceSummary(user.id) : null,
  ]);
  const local = authProvider() !== 'supabase';
  const covered = Boolean(sub && grantsAccess(sub.status, sub.current_period_end));
  return (
    <>
      <PageHeader kicker="Account" title="Your account" description={`${p.email} · member since ${formatDate(p.created_at)}${p.role !== 'reader' ? ` · ${p.role}` : ''}`} />
      <SideLayout
        nav={<SideNav title="Your RocNews" links={ACCOUNT_LINKS} />}
        aside={
          <>
            <OnThisPage />
            <AsideBox title="Need help?">
              <p>Questions about billing, refunds or your account?</p>
              <p className="flex flex-wrap gap-x-3">
                <Link href="/account/billing" className="link">Billing</Link>
                <Link href="/refunds" className="link">Refund policy</Link>
                <Link href="/contact" className="link">Contact us</Link>
              </p>
            </AsideBox>
          </>
        }
      >
        <div className="space-y-10">
        <section>
          <SectionHeader title="Subscription" icon="card" href="/account/billing" linkLabel="Billing" />
          <p className="text-[14.5px] text-ink-2">
            {covered
              ? sub.cancel_at_period_end
                ? `Cancelled. Access until ${formatDate(sub.current_period_end)}.`
                : `Active${sub.current_period_end ? `, renews on ${formatDate(sub.current_period_end)}` : ''}.`
              : sub
                ? 'Your subscription has ended.'
                : 'No subscription yet.'}{' '}
            <Link href="/account/billing" className="link">
              {covered ? 'Manage billing' : 'Subscribe'}
            </Link>
          </p>
        </section>

        {devices && (
          <section>
            <SectionHeader title="Devices" icon="devices" description={`One device at a time. ${devices.left} of ${DEVICE_SWITCH_LIMIT} device switches left in the last ${DEVICE_WINDOW_DAYS} days.`} />
            <ul className="divide-y divide-line">
              {devices.devices.slice(0, 6).map((d) => (
                <li key={d.id} className="flex items-center gap-3 py-2.5 text-[14px]">
                  <Icon name="devices" size={18} className={d.revoked_at ? 'text-faint' : 'text-green'} />
                  <span className="flex-1">
                    <span className={`font-semibold ${d.revoked_at ? 'text-muted' : ''}`}>{d.label || 'Unknown device'}</span>
                    <span className="block text-[12.5px] text-muted">
                      Added {formatDate(d.created_at)}
                      {d.revoked_at ? ` · signed out ${timeAgo(d.revoked_at)}` : ` · last used ${timeAgo(d.last_seen_at)}`}
                    </span>
                  </span>
                  {!d.revoked_at && <span className="text-[11.5px] font-bold uppercase tracking-[0.06em] text-green">Active</span>}
                </li>
              ))}
            </ul>
          </section>
        )}

        <section>
          <SectionHeader title="Profile" description="Optional. Used only to improve recommendations; never shown publicly." />
          <ActionForm action={saveProfile}>
            <Input name="display_name" label="Display name" defaultValue={p.display_name} maxLength={80} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Input name="country" label="Country (2-letter code)" defaultValue={p.country} maxLength={2} placeholder="IN" />
              <Input name="region" label="State / region" defaultValue={p.region} maxLength={80} placeholder="Karnataka" />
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
      </SideLayout>
    </>
  );
}
