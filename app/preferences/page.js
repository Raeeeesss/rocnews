import { requireUser } from '@/lib/auth';
import { getPreferences } from '@/lib/data/user';
import { emailEnabled } from '@/lib/env';
import { CATEGORY_SECTIONS } from '@/lib/sections';
import PreferencesForm from '@/components/preferences/PreferencesForm';
import InstallButton from '@/components/pwa/InstallButton';
import PushToggle from '@/components/pwa/PushToggle';
import { PageHeader } from '@/components/ui/Primitives';
import { SettingsGroup, SettingsItem } from '@/components/ui/Settings';
import SideLayout, { AsideBox } from '@/components/ui/SideLayout';
import SideNav from '@/components/ui/SideNav';
import { ACCOUNT_LINKS } from '@/components/site/page-menus';

export const metadata = { title: 'Notifications & topics', robots: { index: false } };

const LABELS = { markets: 'Markets & trading' };

/**
 * Settings → Notifications & topics. Laid out the way phone settings are
 * (grouped lists, icon tiles, the most used settings first, rare ones folded
 * away): this device, topics, how many notifications, alert words, more.
 */
export default async function PreferencesPage() {
  const user = await requireUser('/preferences');
  const prefs = await getPreferences(user.id);
  const topics = Object.entries(CATEGORY_SECTIONS).map(([key, s]) => [key, LABELS[key] || s.title, s.description]);
  return (
    <>
      <PageHeader kicker="Settings" title="Notifications & topics" description="Pick your topics and how many notifications you want. It applies on every device you use." />
      <SideLayout
        nav={<SideNav title="Your RocNews" links={ACCOUNT_LINKS} />}
        aside={
          <AsideBox title="How notifications work">
            <p>RocNews sends a notification only for stories in the topics you switch on.</p>
            <p>Alert words are the one exception: they match stories in any topic.</p>
            <p>Every notification also stays under Alerts, so nothing is lost if your phone was off.</p>
          </AsideBox>
        }
      >
        <div className="max-w-[720px] space-y-9">
          <SettingsGroup id="device-alerts" title="This device">
            <PushToggle />
            <SettingsItem icon="install_mobile" color="blue" title="Home Screen app" help="Opens full screen, like an app, and notifications arrive reliably.">
              <InstallButton />
            </SettingsItem>
          </SettingsGroup>
          <PreferencesForm prefs={prefs} topics={topics} emailAvailable={emailEnabled()} />
        </div>
      </SideLayout>
    </>
  );
}
