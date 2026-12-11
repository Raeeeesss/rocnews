import { requireUser } from '@/lib/auth';
import { getPreferences } from '@/lib/data/user';
import { emailEnabled } from '@/lib/env';
import { PRESETS } from '@/lib/personalization/presets';
import PreferencesForm, { PresetPicker } from '@/components/preferences/PreferencesForm';
import { PageHeader, SectionHeader } from '@/components/ui/Primitives';

export const metadata = { title: 'Preferences', robots: { index: false } };

export default async function PreferencesPage() {
  const user = await requireUser('/preferences');
  const prefs = await getPreferences(user.id);
  return (
    <>
      <PageHeader kicker="Personalisation" title="Preferences" description="Personalisation is optional. Ranking always starts from importance and verification — your preferences only add boosts." />
      <div className="container-page max-w-3xl space-y-10 py-6">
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
