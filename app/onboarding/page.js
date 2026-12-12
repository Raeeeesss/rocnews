import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import { getPreferences } from '@/lib/data/user';
import { PRESETS } from '@/lib/personalization/presets';
import { PresetPicker } from '@/components/preferences/PreferencesForm';
import { PageHeader } from '@/components/ui/Primitives';
import SideLayout, { AsideBox } from '@/components/ui/SideLayout';

export const metadata = { title: 'Welcome', robots: { index: false } };

export default async function OnboardingPage() {
  const user = await requireUser('/onboarding');
  const prefs = await getPreferences(user.id);
  return (
    <>
      <PageHeader kicker={`Welcome${user.displayName ? `, ${user.displayName}` : ''}`} title="What should RocNews watch for you?" description="Pick a starting point. You can fine-tune or skip — RocNews works without personalisation too." />
      <SideLayout
        aside={
          <>
            <AsideBox title="Why pick a starting point">
              <p>A preset fills in interests, regions, programme types and a few companies to follow, so For You and your alerts are useful from the first day.</p>
              <p>Ranking still starts from importance and verification: a preset only adds boosts.</p>
            </AsideBox>
            <AsideBox title="Change it any time" dark>
              <p>Everything stays editable in Preferences, and RocNews works without personalisation too.</p>
              <p>
                <Link href="/preferences" className="font-semibold text-white underline underline-offset-4">Open Preferences</Link>
              </p>
            </AsideBox>
          </>
        }
      >
        <div className="space-y-6">
        <PresetPicker presets={PRESETS} current={prefs?.preset} />
        <div className="flex flex-wrap gap-2">
          <Link href="/for-you" className="btn-primary">Go to my feed</Link>
          <Link href="/preferences" className="btn-secondary">Choose interests manually</Link>
          <Link href="/" className="btn-ghost">Skip for now</Link>
        </div>
        </div>
      </SideLayout>
    </>
  );
}
