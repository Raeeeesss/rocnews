'use client';

import { useActionState, useEffect, useEffectEvent, useState, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { finishWithoutPush, saveSetupChoices } from '@/app/actions/setup';
import { InstallSteps, promptInstall, useCanPrompt, usePlatform } from '@/components/pwa/install';
import { PUSH_HELP, currentSubscription, pushSupport, turnOnPush } from '@/components/pwa/PushToggle';
import { FormMessage, SubmitButton } from '@/components/ui/Forms';
import Icon from '@/components/ui/Icon';
import FlowSteps from '@/components/flow/FlowSteps';

const PHONES = new Set(['ios-safari', 'ios-other', 'android', 'inapp']);
const FRAME = 'mx-auto w-full max-w-[680px] px-4 pb-14 pt-6 sm:px-6 sm:pt-10';
const noop = () => () => {};

const LEVELS = [
  ['everything', 'Every story', 'A notification for every new story in your topics, the moment RocNews has it.'],
  ['important', 'Important stories', 'Top stories, breaking news and anything you can act on.'],
  ['actionable', 'Act-now only', 'Free credits, betas, early access, deadlines and breaking news.'],
];

function Steps({ step }) {
  return <FlowSteps steps={['Topics', 'Home Screen', 'Alerts']} current={step} label="Set-up steps" />;
}

const BIG_BUTTON = 'btn-primary h-[52px] w-full !text-[16px]';
const TITLE = 'font-serif text-[27px] font-bold leading-[1.15] tracking-[-0.01em] text-ink sm:text-[32px]';

/** Step 1: topics and which notifications to get. */
function ChooseStep({ topics, selected, level, keywords, onDone }) {
  const [state, action] = useActionState(saveSetupChoices, null);
  useEffect(() => {
    if (state?.ok) onDone();
  }, [state, onDone]);
  return (
    <form action={action} className="space-y-8">
      <div>
        <h1 className={TITLE}>What should RocNews bring you?</h1>
        <p className="mt-2 text-[15.5px] leading-relaxed text-ink-2">Everything is ticked. Untick what you don’t want; you can change it any time in Preferences.</p>
      </div>
      <fieldset>
        <legend className="mb-3 text-[16px] font-extrabold">Topics</legend>
        <div className="grid gap-px border border-line bg-line sm:grid-cols-2">
          {topics.map(([key, title, description]) => (
            <label key={key} className="flex cursor-pointer gap-3 bg-card p-3.5 has-[:checked]:bg-green-soft">
              <input type="checkbox" name="interests" value={key} defaultChecked={selected.includes(key)} className="mt-1 h-4 w-4 shrink-0 accent-green" />
              <span>
                <span className="flex items-center gap-2 text-[15px] font-bold">
                  <Icon name={key} size={17} /> {title}
                </span>
                <span className="mt-0.5 block text-[13px] leading-snug text-muted">{description}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-3 text-[16px] font-extrabold">Notifications on your phone</legend>
        <div className="grid gap-px border border-line bg-line">
          {LEVELS.map(([key, title, help]) => (
            <label key={key} className="flex cursor-pointer gap-3 bg-card p-3.5 has-[:checked]:bg-green-soft">
              <input type="radio" name="alert_level" value={key} defaultChecked={level === key} className="mt-1 h-4 w-4 shrink-0 accent-green" />
              <span>
                <span className="block text-[15px] font-bold">
                  {title}
                  {key === 'everything' && <span className="ml-2 text-[11px] font-bold uppercase tracking-[0.05em] text-green">Recommended</span>}
                </span>
                <span className="mt-0.5 block text-[13px] leading-snug text-muted">{help}</span>
              </span>
            </label>
          ))}
        </div>
        <label className="mt-5 block">
          <span className="mb-1.5 block text-[15px] font-semibold text-ink">Also alert me about these words</span>
          <span className="mb-2 block text-[13.5px] text-muted">Optional. Separate them with commas.</span>
          <textarea name="alert_keywords" rows={2} maxLength={900} defaultValue={keywords} placeholder="Claude, WhatsApp beta, Nvidia, bitcoin" className="w-full" />
        </label>
      </fieldset>
      <FormMessage state={state} />
      {/* Stays in reach at the bottom of a phone screen while the topics scroll. */}
      <div className="sticky bottom-0 z-10 -mx-4 border-t border-line bg-paper px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 sm:static sm:mx-0 sm:border-0 sm:p-0">
        <SubmitButton pendingLabel="Saving…" className={BIG_BUTTON}>
          Continue <Icon name="arrow-right" size={18} />
        </SubmitButton>
      </div>
    </form>
  );
}

/** Step 2: Home Screen. Required on phones; offered on computers that can install. */
function HomeScreenStep({ platform, phone, onSkip }) {
  const canPrompt = useCanPrompt();
  const [added, setAdded] = useState(false);
  const ios = platform === 'ios-safari' || platform === 'ios-other';

  async function add() {
    if (await promptInstall()) setAdded(true);
  }

  return (
    <div className="space-y-6">
      <div>
        <Image src="/icons/icon-192.png" width={56} height={56} alt="" unoptimized loading="eager" className="mb-4 h-14 w-14 border border-line" />
        <h1 className={TITLE}>{phone ? 'Add RocNews to your Home Screen' : 'Install RocNews on this computer'}</h1>
        <p className="mt-2 text-[15.5px] leading-relaxed text-ink-2">
          {phone
            ? 'RocNews works as an app on your phone. Notifications reach you through the Home Screen app, so this step is needed.'
            : 'It opens in its own window, like an app. You can also keep using it in the browser.'}
        </p>
      </div>

      {added ? (
        <p role="status" className="border-l-[3px] border-green py-1 pl-3 text-[15px] font-semibold text-green">
          Added. Now open RocNews from your {phone ? 'Home Screen' : 'apps'} to finish.
        </p>
      ) : canPrompt ? (
        <button type="button" onClick={add} className={BIG_BUTTON}>
          <Icon name="download" size={18} /> {phone ? 'Add to Home Screen' : 'Install RocNews'}
        </button>
      ) : phone ? (
        <div className="border-2 border-ink p-4 sm:p-5">
          <p className="mb-3 text-[16px] font-bold text-ink">How to add it</p>
          <InstallSteps platform={platform} large />
        </div>
      ) : null}

      {phone && !added && (
        <div className="border-l-[3px] border-green pl-4">
          <p className="text-[16px] font-bold text-ink">Then, in the RocNews app</p>
          <ul className="mt-2 list-disc space-y-1.5 pl-5 text-[15.5px] leading-snug text-ink-2">
            <li>
              Tap <b>Allow</b> when it asks about notifications.
            </li>
            {ios && <li>Sign in with the same email. The set-up finishes there.</li>}
          </ul>
        </div>
      )}
      {phone && !added && <p className="text-[14px] text-muted">Already added it? Close this page and open RocNews from your Home Screen.</p>}
      {!phone && (
        <button type="button" onClick={onSkip} className="btn-secondary h-12 w-full !text-[16px] sm:w-auto sm:!px-6">
          Continue <Icon name="arrow-right" size={16} />
        </button>
      )}
    </div>
  );
}

const DENIED_HELP = {
  ios: 'Open the iPhone Settings app → Notifications → RocNews, turn on “Allow Notifications”, then come back here.',
  android: 'Touch and hold the RocNews icon → App info → Notifications, turn them on, then come back here.',
};

/** Step 3: notifications on for this device. */
function AlertsStep({ platform, next }) {
  const router = useRouter();
  const support = useSyncExternalStore(noop, pushSupport, () => 'loading');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [canSkip, setCanSkip] = useState(false);

  const finish = () => {
    router.replace(next);
    router.refresh();
  };

  async function enable() {
    setBusy(true);
    setError(null);
    try {
      const res = await turnOnPush();
      if (res.ok) return finish();
      setError(res);
      if (res.kind === 'service' || res.kind === 'server') setCanSkip(true);
    } catch (err) {
      setError({ kind: 'service', error: err?.message || 'Could not turn on notifications.' });
      setCanSkip(true);
    } finally {
      setBusy(false);
    }
  }

  // Allowed already (the Home Screen app asks the moment it opens): save it without another tap.
  const autoEnable = useEffectEvent(() => {
    currentSubscription()
      .then((sub) => sub && Notification.permission === 'granted' && enable())
      .catch(() => {});
  });
  useEffect(() => {
    if (support === 'ready') autoEnable();
  }, [support]);

  async function skip() {
    setBusy(true);
    const res = await finishWithoutPush().catch(() => null);
    if (res?.ok) return finish();
    setBusy(false);
    setError({ kind: 'server', error: res?.error || 'Please try again.' });
  }

  const deniedHelp = /ios/.test(platform) || /iPhone|iPad/.test(globalThis.navigator?.userAgent || '') ? DENIED_HELP.ios
    : /Android/.test(globalThis.navigator?.userAgent || '') ? DENIED_HELP.android : PUSH_HELP.denied;
  const denied = support === 'denied' || error?.kind === 'denied';
  const unable = support === 'unsupported' || support === 'unconfigured' || support === 'ios-install';

  return (
    <div className="space-y-6">
      <div>
        <h1 className={TITLE}>Turn on news notifications</h1>
        <p className="mt-2 text-[15.5px] leading-relaxed text-ink-2">Get every story you chose the moment it breaks, on this {PHONES.has(platform) || platform === 'installed' ? 'phone' : 'device'}. You can change how many in Preferences.</p>
      </div>

      {support === 'loading' ? (
        <div className="h-12 w-64 animate-pulse bg-paper-2" aria-hidden />
      ) : denied ? (
        <div className="space-y-3 border border-red p-4">
          <p className="text-[15px] font-bold text-red">Notifications are blocked for RocNews.</p>
          <p className="text-[14.5px] text-ink-2">{deniedHelp}</p>
          <button type="button" onClick={() => window.location.reload()} className={BIG_BUTTON}>
            <Icon name="refresh" size={16} /> I’ve turned them on
          </button>
        </div>
      ) : unable ? (
        <div className="space-y-3">
          <p className="flex items-start gap-2 text-[14.5px] text-ink-2">
            <Icon name="info" size={17} className="mt-0.5 shrink-0" />
            {support === 'unsupported' ? 'This browser can’t show notifications. Chrome, Edge, Firefox and Safari can; on iPhone, iOS 16.4 or newer is needed.' : PUSH_HELP[support]}
          </p>
          <button type="button" onClick={skip} disabled={busy} className={BIG_BUTTON}>
            Continue to RocNews <Icon name="arrow-right" size={16} />
          </button>
        </div>
      ) : (
        <button type="button" onClick={enable} disabled={busy} className={BIG_BUTTON}>
          <Icon name={busy ? 'refresh' : 'bell'} size={18} className={busy ? 'icon-spin' : ''} />
          {busy ? 'Turning on…' : 'Turn on notifications'}
        </button>
      )}

      {error && !denied && <p role="alert" className="border-l-[3px] border-red py-1 pl-3 text-[14px] font-medium text-red">{error.error}</p>}
      {canSkip && !denied && (
        <button type="button" onClick={skip} disabled={busy} className="btn-ghost h-12 w-full !text-[15px]">
          Continue without notifications on this device
        </button>
      )}
    </div>
  );
}

/**
 * The set-up every reader finishes before reading: topics and alerts, Home Screen
 * (required on phones), notifications on. Which steps are left comes from the
 * server (choose) and from this browser (installed or not).
 */
export default function SetupWizard({ choose, alerts, topics, selected, level, keywords, next }) {
  const router = useRouter();
  const platform = usePlatform();
  const [chosen, setChosen] = useState(!choose);
  // Notifications already on for this device (or not possible here): done once the choices are saved.
  const finished = chosen && !alerts;
  const [skipInstall, setSkipInstall] = useState(false);
  const canPrompt = useCanPrompt();
  const phone = PHONES.has(platform);
  // Computers only see the install step when the browser can install.
  const needsHomeScreen = platform !== 'installed' && (phone || (canPrompt && !skipInstall));
  const step = !chosen ? 1 : needsHomeScreen ? 2 : 3;

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [step]);

  useEffect(() => {
    if (!finished) return;
    router.replace(next);
    router.refresh();
  }, [finished, next, router]);

  if (finished) return <p role="status" className={`${FRAME} text-[16px] font-semibold text-green`}>Saved. Opening RocNews…</p>;
  if (platform === 'server' && chosen) return <div className={FRAME}><div className="h-40 animate-pulse bg-paper-2" aria-hidden /></div>;
  return (
    <div className={FRAME}>
      <Steps step={step} />
      {step === 1 && <ChooseStep topics={topics} selected={selected} level={level} keywords={keywords} onDone={() => setChosen(true)} />}
      {step === 2 && <HomeScreenStep platform={platform} phone={phone} onSkip={() => setSkipInstall(true)} />}
      {step === 3 && <AlertsStep platform={platform} next={next} />}
    </div>
  );
}
