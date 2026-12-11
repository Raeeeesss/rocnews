'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import Icon from '@/components/ui/Icon';
import { isIos, isStandalone } from './PushToggle';

const noop = () => () => {};

/**
 * "Install app": uses the browser's install prompt where there is one
 * (Chrome, Edge, Android) and explains Add to Home Screen on iPhone/iPad.
 * Renders nothing once RocNews is running as an installed app.
 */
export default function InstallButton({ className = 'btn-secondary' }) {
  const platform = useSyncExternalStore(noop, () => (isStandalone() ? 'installed' : isIos() ? 'ios' : 'web'), () => 'server');
  const [prompt, setPrompt] = useState(null);
  const [installed, setInstalled] = useState(false);
  const [showIos, setShowIos] = useState(false);

  useEffect(() => {
    const onPrompt = (e) => {
      e.preventDefault();
      setPrompt(e);
    };
    const onInstalled = () => {
      setInstalled(true);
      setPrompt(null);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (platform === 'installed' || installed) {
    return (
      <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-green">
        <Icon name="check" size={15} /> Installed
      </span>
    );
  }
  if (platform === 'ios') {
    return (
      <div className="space-y-2">
        <button type="button" className={className} onClick={() => setShowIos((v) => !v)} aria-expanded={showIos}>
          <Icon name="download" size={16} /> Add to Home Screen
        </button>
        {showIos && (
          <ol className="list-decimal space-y-1 pl-5 text-[13.5px] text-ink-2">
            <li>Open this page in Safari.</li>
            <li>
              Tap the Share button <Icon name="share" size={14} className="inline align-[-2px]" />.
            </li>
            <li>Choose “Add to Home Screen”, then open RocNews from your Home Screen.</li>
          </ol>
        )}
      </div>
    );
  }
  if (!prompt) return null;
  return (
    <button
      type="button"
      className={className}
      onClick={async () => {
        prompt.prompt();
        const choice = await prompt.userChoice.catch(() => null);
        if (choice?.outcome === 'accepted') setInstalled(true);
        setPrompt(null);
      }}
    >
      <Icon name="download" size={16} /> Install the app
    </button>
  );
}
