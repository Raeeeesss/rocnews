import { requireUser } from '@/lib/auth';
import { getPreferences } from '@/lib/data/user';
import { emailEnabled } from '@/lib/env';
import { PRESETS } from '@/lib/personalization/presets';
import PreferencesForm, { PresetPicker } from '@/components/preferences/PreferencesForm';
import InstallButton from '@/components/pwa/InstallButton';
import PushToggle from '@/components/pwa/PushToggle';
import { PageHeader, SectionHeader } from '@/components/ui/Primitives';
import SideLayout, { AsideBox } from '@/components/ui/SideLayout';
import SideNav from '@/components/ui/SideNav';
import { ACCOUNT_LINKS } from '@/components/site/page-menus';
import OnThisPage from '@/components/ui/OnThisPage';

export const metadata = { title: 'Preferences', robots: { index: false } };

export default async function PreferencesPage() {
  const user = await requireUser('/preferences');
  const prefs = await getPreferences(user.id);
  return (
    <>
      <PageHeader kicker="Personalisation" title="Preferences" description="Personalisation is optional. Ranking always starts from importance and verification — your preferences only add boosts." />
      <SideLayout
        nav={<SideNav title="Your RocNews" links={ACCOUNT_LINKS} />}
        aside={
          <>
            <OnThisPage />
            <AsideBox title="How your feed is ranked">
              <p>Ranking always starts from importance and verification. Your interests, regions and follows only add boosts on top.</p>
              <p>Alerts follow the settings below, on every device where you turn them on.</p>
            </AsideBox>
          </>
        }
      >
        <div className="space-y-10">
        <section id="device-alerts" className="border-y border-ink py-5">
          <div>
            <div className="min-w-0 space-y-3">
              <div>
                <h2 className="headline text-[22px]">Alerts on this device</h2>
                <p className="text-[13.5px] text-muted">Get a notification on your phone or computer the moment something matches your alert settings below.</p>
              </div>
              <PushToggle />
              <div className="border-t border-line pt-3">
                <p className="mb-2 text-[13.5px] text-muted">RocNews works best installed as an app: it opens full screen and alerts arrive reliably.</p>
                <InstallButton />
              </div>
            </div>
          </div>
        </section>
        <section>
          <SectionHeader title="Start from a preset" description="Applies interests, regions, opportunity types and a few follows. Everything stays editable." />
          <PresetPicker presets={PRESETS} current={prefs?.preset} />
        </section>
        <section>
          <SectionHeader title="Fine-tune" />
          <PreferencesForm prefs={prefs} emailAvailable={emailEnabled()} />
        </section>
        </div>
      </SideLayout>
    </>
  );
}
