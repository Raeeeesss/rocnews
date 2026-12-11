import { requireUser } from '@/lib/auth';
import { getPreferences } from '@/lib/data/user';
import { emailEnabled } from '@/lib/env';
import { PRESETS } from '@/lib/personalization/presets';
import PreferencesForm, { PresetPicker } from '@/components/preferences/PreferencesForm';
import InstallButton from '@/components/pwa/InstallButton';
import PushToggle from '@/components/pwa/PushToggle';
import Icon from '@/components/ui/Icon';
import { PageHeader, SectionHeader } from '@/components/ui/Primitives';

export const metadata = { title: 'Preferences', robots: { index: false } };

export default async function PreferencesPage() {
  const user = await requireUser('/preferences');
  const prefs = await getPreferences(user.id);
  return (
    <>
      <PageHeader kicker="Personalisation" title="Preferences" description="Personalisation is optional. Ranking always starts from importance and verification — your preferences only add boosts." />
      <div className="container-page *:max-w-3xl space-y-10 py-6">
        <section id="device-alerts" className="card p-5">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-green-soft text-green">
              <Icon name="bell" size={20} />
            </span>
            <div className="min-w-0 flex-1 space-y-3">
              <div>
                <h2 className="text-[16px] font-bold">Alerts on this device</h2>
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
    </>
  );
}
