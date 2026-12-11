import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import { getPreferences } from '@/lib/data/user';
import { PRESETS } from '@/lib/personalization/presets';
import { PresetPicker } from '@/components/preferences/PreferencesForm';
import { PageHeader } from '@/components/ui/Primitives';

export const metadata = { title: 'Welcome', robots: { index: false } };

export default async function OnboardingPage() {
  const user = await requireUser('/onboarding');
  const prefs = await getPreferences(user.id);
  return (
    <>
      <PageHeader kicker={`Welcome${user.displayName ? `, ${user.displayName}` : ''}`} title="What should RocNews watch for you?" description="Pick a starting point. You can fine-tune or skip — RocNews works without personalisation too." />
      <div className="container-page *:max-w-3xl space-y-6 py-6">
        <PresetPicker presets={PRESETS} current={prefs?.preset} />
        <div className="flex flex-wrap gap-2">
          <Link href="/for-you" className="btn-primary">Go to my feed</Link>
          <Link href="/preferences" className="btn-secondary">Choose interests manually</Link>
          <Link href="/" className="btn-ghost">Skip for now</Link>
        </div>
      </div>
    </>
  );
}
