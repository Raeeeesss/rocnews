import Link from '@/components/ui/Link';
import { requireUser } from '@/lib/auth';
import { deviceBindingEnabled, deviceSummary, DEVICE_SWITCH_LIMIT, DEVICE_WINDOW_DAYS } from '@/lib/auth/devices';
import { getSubscription, grantsAccess } from '@/lib/billing/access';
import { isPaidAhead } from '@/lib/billing/plans';
import { getPreferences, getProfile } from '@/lib/data/user';
import { authProvider } from '@/lib/env';
import { changePasswordAction, signOutAction } from '@/app/actions/auth';
import { saveProfile } from '@/app/actions/user';
import { formatDate, timeAgo } from '@/lib/format';
import DeleteAccountForm from '@/components/preferences/DeleteAccountForm';
import { ActionForm, SubmitButton } from '@/components/ui/Forms';
import { PageHeader } from '@/components/ui/Primitives';
import { SettingIcon, SettingsDetails, SettingsGroup, SettingsItem, SettingsLink } from '@/components/ui/Settings';
import SideLayout, { AsideBox } from '@/components/ui/SideLayout';
import SideNav from '@/components/ui/SideNav';
import { ACCOUNT_LINKS } from '@/components/site/page-menus';

export const metadata = { title: 'Account', robots: { index: false } };

function Input({ name, label, defaultValue, ...rest }) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={name}>{label}</label>
      <input id={name} name={name} defaultValue={defaultValue ?? ''} {...rest} />
    </div>
  );
}

/** One line on the subscription for the Billing row. */
function billingLine(sub) {
  if (!sub) return 'No subscription yet.';
  if (!grantsAccess(sub.status, sub.current_period_end)) return 'Your subscription has ended.';
  const until = sub.current_period_end ? formatDate(sub.current_period_end) : null;
  if (isPaidAhead(sub)) return until ? `Paid until ${until}.` : 'Paid.';
  if (sub.cancel_at_period_end) return until ? `Cancelled. Reading until ${until}.` : 'Cancelled.';
  return until ? `Active. Renews on ${until}.` : 'Active.';
}

/**
 * "You": every setting in one list, the way phone settings screens are laid out:
 * subscription first, then notifications, saved things, devices, account, help,
 * and deleting the account last and apart.
 */
export default async function AccountPage() {
  const user = await requireUser('/account');
  const [p, sub, devices, prefs] = await Promise.all([
    getProfile(user.id),
    getSubscription(user.id),
    deviceBindingEnabled() ? deviceSummary(user.id) : null,
    getPreferences(user.id),
  ]);
  const local = authProvider() !== 'supabase';
  const topics = (prefs?.interests?.length ? prefs.interests : prefs?.alert_categories || []).length;
  return (
    <>
      <PageHeader kicker="Settings" title="Your account" description={`${p.email} · member since ${formatDate(p.created_at)}${p.role !== 'reader' ? ` · ${p.role}` : ''}`} />
      <SideLayout
        nav={<SideNav title="Your RocNews" links={ACCOUNT_LINKS} />}
        aside={
          <AsideBox title="Need help?">
            <p>Questions about billing, refunds or your account?</p>
            <p className="flex flex-wrap gap-x-3">
              <Link href="/account/billing" className="link">Billing</Link>
              <Link href="/refunds" className="link">Refund policy</Link>
              <Link href="/contact" className="link">Contact us</Link>
            </p>
          </AsideBox>
        }
      >
        <div className="max-w-[720px] space-y-9">
          <SettingsGroup title="Subscription">
            <SettingsLink href="/account/billing" icon="credit_card" color="green" title="Billing" help={billingLine(sub)} />
          </SettingsGroup>

          <SettingsGroup title="Notifications">
            <SettingsLink
              href="/preferences"
              icon="notifications"
              color="red"
              title="Notifications & topics"
              help="Your topics, and how many notifications you get."
              value={topics ? `${topics} topic${topics === 1 ? '' : 's'}` : null}
            />
            <SettingsLink href="/notifications" icon="inbox" color="blue" title="Alerts" help="Every notification RocNews sent you." />
          </SettingsGroup>

          <SettingsGroup title="Saved">
            <SettingsLink href="/bookmarks" icon="bookmark" color="sky" title="Bookmarks" />
            <SettingsLink href="/collections" icon="collections_bookmark" color="violet" title="Collections" />
            <SettingsLink href="/following" icon="star" color="amber" title="Following" help="Companies and people you follow." />
            <SettingsLink href="/opportunities/tracker" icon="event_note" color="teal" title="Programme tracker" help="Programmes you are applying to." />
          </SettingsGroup>

          {devices && (
            <SettingsGroup
              id="devices"
              title="Devices"
              description={`One device at a time. ${devices.left} of ${DEVICE_SWITCH_LIMIT} device switches left in the last ${DEVICE_WINDOW_DAYS} days.`}
            >
              {devices.devices.slice(0, 6).map((d) => (
                <SettingsItem
                  key={d.id}
                  icon="devices"
                  color={d.revoked_at ? 'gray' : 'ink'}
                  title={d.label || 'Unknown device'}
                  help={`Added ${formatDate(d.created_at)}${d.revoked_at ? ` · signed out ${timeAgo(d.revoked_at)}` : ` · last used ${timeAgo(d.last_seen_at)}`}`}
                >
                  {!d.revoked_at && <span className="text-[11.5px] font-bold uppercase tracking-[0.06em] text-green">Active</span>}
                </SettingsItem>
              ))}
            </SettingsGroup>
          )}

          <SettingsGroup title="Account">
            <SettingsDetails icon="person" color="ink" title="Profile" help="Optional. Helps recommendations; never shown publicly.">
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
            </SettingsDetails>
            <SettingsDetails icon="key" color="gray" title="Change password">
              <ActionForm action={changePasswordAction} resetOnSuccess>
                {local && <Input name="current" label="Current password" type="password" autoComplete="current-password" required />}
                <Input name="password" label="New password (10+ characters)" type="password" autoComplete="new-password" minLength={10} required />
                <Input name="confirm" label="Repeat new password" type="password" autoComplete="new-password" minLength={10} required />
                <SubmitButton pendingLabel="Updating…">Change password</SubmitButton>
              </ActionForm>
            </SettingsDetails>
            <li>
              <form action={signOutAction}>
                <button type="submit" className="-mx-2 flex min-h-[62px] w-[calc(100%+1rem)] items-center gap-3.5 px-2 py-3 text-left hover:bg-paper-2">
                  <SettingIcon name="logout" color="gray" />
                  <span className="flex-1 text-[15.5px] font-semibold text-ink">Sign out</span>
                </button>
              </form>
            </li>
          </SettingsGroup>

          <SettingsGroup title="Help">
            <SettingsLink href="/contact" icon="mail" color="blue" title="Contact us" />
            <SettingsLink href="/refunds" icon="currency_rupee" color="green" title="Refunds & cancellation" />
            <SettingsLink href="/privacy" icon="lock" color="gray" title="Privacy" />
            <SettingsLink href="/terms" icon="description" color="gray" title="Terms" />
          </SettingsGroup>

          <SettingsGroup title="Delete account" description="Removes your email, settings, bookmarks, collections, follows, tracked programmes and notifications for good. See the privacy policy." className="pt-6">
            <SettingsDetails icon="delete" color="red" title="Delete my account" danger>
              <DeleteAccountForm />
            </SettingsDetails>
          </SettingsGroup>
        </div>
      </SideLayout>
    </>
  );
}
