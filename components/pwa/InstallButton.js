'use client';

import { useState } from 'react';
import Icon from '@/components/ui/Icon';
import { InstallSteps, promptInstall, useCanPrompt, usePlatform } from './install';

/**
 * "Install app": uses the browser's install prompt where there is one
 * (Chrome, Edge, Android) and shows the Add to Home Screen steps elsewhere
 * (iPhone and iPad in Safari, Chrome or Edge). Says "Installed" once
 * RocNews runs as an installed app.
 */
export default function InstallButton({ className = 'btn-secondary' }) {
  const platform = usePlatform();
  const canPrompt = useCanPrompt();
  const [showSteps, setShowSteps] = useState(false);

  if (platform === 'server') return null;
  if (platform === 'installed') {
    return (
      <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-green">
        <Icon name="check" size={15} /> Installed
      </span>
    );
  }
  if (canPrompt) {
    return (
      <button type="button" className={className} onClick={() => promptInstall()}>
        <Icon name="download" size={16} /> Install the app
      </button>
    );
  }
  return (
    <div className="space-y-2">
      <button type="button" className={className} onClick={() => setShowSteps((v) => !v)} aria-expanded={showSteps}>
        <Icon name="download" size={16} /> {platform === 'desktop' ? 'Install the app' : 'Add to Home Screen'}
      </button>
      {showSteps && <InstallSteps platform={platform} />}
    </div>
  );
}
