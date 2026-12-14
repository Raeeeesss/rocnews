'use client';

import { useActionState, useEffect, useEffectEvent, useState, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { finishWithoutPush, saveSetupChoices } from '@/app/actions/setup';
import { InstallSteps, promptInstall, useCanPrompt, usePlatform } from '@/components/pwa/install';
import { PUSH_HELP, currentSubscription, pushSupport, turnOnPush } from '@/components/pwa/PushToggle';
import { FormMessage, SubmitButton } from '@/components/ui/Forms';
import Icon from '@/components/ui/Icon';

const PHONES = new Set(['ios-safari', 'ios-other', 'android', 'inapp']);
const noop = () => () => {};

const LEVELS = [
  ['everything', 'Every story', 'A notification for every new story in your topics, the moment RocNews has it.'],
  ['important', 'Important stories', 'Top stories, breaking news and anything you can act on.'],
  ['actionable', 'Act-now only', 'Free credits, betas, early access, deadlines and breaking news.'],
];

function Steps({ step }) {
  const names = ['Your news', 'Home Screen', 'Notifications'];
  return (
    <ol className="mb-6 grid grid-cols-3 border-y border-ink text-[12px] font-bold uppercase tracking-[0.06em]">
      {names.map((n, i) => (
        <li key={n} className={`px-2 py-2.5 ${i + 1 === step ? 'bg-ink text-white' : i + 1 < step ? 'text-green' : 'text-muted'}`}>
          <span className="mr-1.5">{i + 1 < step ? '✓' : i + 1}</span>
          {n}
        </li>
      ))}
    </ol>
  );
}

/** Step 1: topics and which notifications to get. */
function ChooseStep({ topics, selected, level, keywords, onDone }) {
  const [state, action] = useActionState(saveSetupChoices, null);
  useEffect(() => {
    if (state?.ok) onDone();
  }, [state, onDone]);
  return (
    <form action={action} className="space-y-8">
      <div>
        <h1 className="headline text-[30px] leading-tight sm:text-[36px]">What should RocNews bring you?</h1>
        <p className="mt-2 text-[15px] text-muted">Tech news from every country. Untick what you don’t want; you can change it any time in Preferences.</p>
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
        <label className="mt-4 block">
          <span className="mb-1 block text-[14px] font-medium text-ink-2">Also alert me about these words (optional, separated by commas)</span>
          <textarea name="alert_keywords" rows={2} maxLength={900} defaultValue={keywords} placeholder="Claude, WhatsApp beta, Nvidia, bitcoin" className="w-full" />
        </label>
      </fieldset>
      <FormMessage state={state} />
      <SubmitButton pendingLabel="Saving…" className="btn-primary w-full sm:w-auto">
        Continue <Icon name="arrow-right" size={16} />
      </SubmitButton>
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
      <div className="flex items-start gap-4">
        <Image src="/icons/icon-192.png" width={64} height={64} alt="" unoptimized loading="eager" className="h-16 w-16 shrink-0 border border-line" />
        <div>
          <h1 className="headline text-[28px] leading-tight sm:text-[34px]">{phone ? 'Add RocNews to your Home Screen' : 'Install RocNews on this computer'}</h1>
          <p className="mt-2 text-[15px] text-muted">
            {phone
              ? 'RocNews works as an app on your phone. News notifications reach you from the Home Screen app, so this step is needed.'
              : 'It opens in its own window, like an app. You can also keep using it in the browser.'}
          </p>
        </div>
      </div>

      {added ? (
        <p role="status" className="border-l-[3px] border-green py-1 pl-3 text-[15px] font-semibold text-green">
          Added. Now open RocNews from your {phone ? 'Home Screen' : 'apps'} to finish.
        </p>
      ) : canPrompt ? (
        <button type="button" onClick={add} className="btn-primary w-full py-4 text-[17px] sm:w-auto">
          <Icon name="download" size={18} /> {phone ? 'Add to Home Screen' : 'Install RocNews'}
        </button>
      ) : phone ? (
        <div className="border border-ink p-4">
          <p className="mb-3 text-[15px] font-bold">How to add it</p>
          <InstallSteps platform={platform} />
        </div>
      ) : null}

      {phone && ios && !added && (
        <p className="text-[14px] text-ink-2">
          Then open RocNews from your Home Screen. It asks you to <b>turn on notifications</b> straight away; tap Allow, then <b>sign in with the same email</b>. Setup finishes there.
        </p>
      )}
      {phone && !added && <p className="text-[13.5px] text-muted">Already added it? Close this page and open RocNews from your Home Screen.</p>}
      {!phone && (
        <button type="button" onClick={onSkip} className="btn-secondary">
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
        <h1 className="headline text-[28px] leading-tight sm:text-[34px]">Turn on news notifications</h1>
        <p className="mt-2 text-[15px] text-muted">Get every story you chose the moment it breaks, on this {PHONES.has(platform) || platform === 'installed' ? 'phone' : 'device'}. You can change how many in Preferences.</p>
      </div>

      {support === 'loading' ? (
        <div className="h-12 w-64 animate-pulse bg-paper-2" aria-hidden />
      ) : denied ? (
        <div className="space-y-3 border border-red p-4">
          <p className="text-[15px] font-bold text-red">Notifications are blocked for RocNews.</p>
          <p className="text-[14.5px] text-ink-2">{deniedHelp}</p>
          <button type="button" onClick={() => window.location.reload()} className="btn-primary">
            <Icon name="refresh" size={16} /> I’ve turned them on
          </button>
        </div>
      ) : unable ? (
        <div className="space-y-3">
          <p className="flex items-start gap-2 text-[14.5px] text-ink-2">
            <Icon name="info" size={17} className="mt-0.5 shrink-0" />
            {support === 'unsupported' ? 'This browser can’t show notifications. Chrome, Edge, Firefox and Safari can; on iPhone, iOS 16.4 or newer is needed.' : PUSH_HELP[support]}
          </p>
          <button type="button" onClick={skip} disabled={busy} className="btn-primary">
            Continue to RocNews <Icon name="arrow-right" size={16} />
          </button>
        </div>
      ) : (
        <button type="button" onClick={enable} disabled={busy} className="btn-primary w-full py-4 text-[17px] sm:w-auto">
          <Icon name={busy ? 'refresh' : 'bell'} size={18} className={busy ? 'icon-spin' : ''} />
          {busy ? 'Turning on…' : 'Turn on notifications'}
        </button>
      )}

      {error && !denied && <p role="alert" className="border-l-[3px] border-red py-1 pl-3 text-[14px] font-medium text-red">{error.error}</p>}
      {canSkip && !denied && (
        <button type="button" onClick={skip} disabled={busy} className="btn-ghost">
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

  if (finished) return <p role="status" className="mx-auto max-w-2xl py-10 text-[16px] font-semibold text-green">Saved. Opening RocNews…</p>;
  if (platform === 'server' && chosen) return <div className="h-40 animate-pulse bg-paper-2" aria-hidden />;
  return (
    <div className="mx-auto max-w-2xl">
      <Steps step={step} />
      {step === 1 && <ChooseStep topics={topics} selected={selected} level={level} keywords={keywords} onDone={() => setChosen(true)} />}
      {step === 2 && <HomeScreenStep platform={platform} phone={phone} onSkip={() => setSkipInstall(true)} />}
      {step === 3 && <AlertsStep platform={platform} next={next} />}
    </div>
  );
}
