'use client';

import { useActionState, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { applyPreset, savePreferences } from '@/app/actions/user';
import { FormMessage, SubmitButton } from '@/components/ui/Forms';
import {
  ALERT_LEVEL_OPTIONS, INTEREST_OPTIONS, MAX_ALERT_KEYWORDS, NOTIFY_DEFAULTS, NOTIFY_OPTIONS, OPPORTUNITY_TYPE_OPTIONS, REGION_OPTIONS,
} from '@/lib/personalization/options';

const INTERESTS = INTEREST_OPTIONS;
const REGIONS = REGION_OPTIONS;
const OPP_TYPES = OPPORTUNITY_TYPE_OPTIONS;
const NOTIFY = NOTIFY_OPTIONS;

function Chips({ name, options, selected }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map(([v, l]) => (
        <label key={v} className="cursor-pointer">
          <input type="checkbox" name={name} value={v} defaultChecked={selected.includes(v)} className="peer sr-only" />
          <span className="inline-block rounded-full border border-line-2 bg-card px-3 py-1.5 text-[13px] font-semibold text-ink-2 transition-colors peer-checked:border-green peer-checked:bg-green-soft peer-checked:text-green peer-focus-visible:ring-2 peer-focus-visible:ring-green/30">
            {l}
          </span>
        </label>
      ))}
    </div>
  );
}

export function PresetPicker({ presets, current }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState(null);
  const router = useRouter();
  return (
    <div>
      <div className="grid gap-3 sm:grid-cols-2">
        {Object.entries(presets).map(([key, p]) => (
          <button
            key={key}
            type="button"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const res = await applyPreset(key);
                setMsg(res?.message || res?.error);
                router.refresh();
              })
            }
            className={`card p-4 text-left transition-colors hover:border-green/50 ${current === key ? 'border-green ring-2 ring-green/20' : ''}`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[15px] font-bold">{p.label}</span>
              {current === key && <span className="text-[11px] font-bold uppercase text-green">Active</span>}
            </div>
            <p className="mt-1 text-[13px] text-muted">{p.description}</p>
          </button>
        ))}
      </div>
      {msg && <p role="status" className="mt-3 text-[13.5px] font-medium text-green">{msg}</p>}
    </div>
  );
}

export default function PreferencesForm({ prefs, emailAvailable }) {
  const p = prefs || {};
  const notify = { ...NOTIFY_DEFAULTS, ...(p.notify || {}) };
  const reminders = p.deadline_reminder_days || [7, 1];
  // The result lives here (not inside the keyed <form>) so the confirmation survives the
  // remount that resets the uncontrolled inputs when saved preferences or a preset change.
  const [state, formAction] = useActionState(savePreferences, null);
  return (
    <form action={formAction} className="space-y-8" key={JSON.stringify(p.updated_at || '')}>
      <fieldset className="space-y-3">
        <legend className="text-[16px] font-extrabold">Interests</legend>
        <Chips name="interests" options={INTERESTS} selected={p.interests || []} />
      </fieldset>
      <fieldset className="space-y-3">
        <legend className="text-[16px] font-extrabold">Regions</legend>
        <Chips name="regions" options={REGIONS} selected={p.regions || []} />
      </fieldset>
      <fieldset className="space-y-3">
        <legend className="text-[16px] font-extrabold">Opportunity types</legend>
        <Chips name="opportunity_types" options={OPP_TYPES} selected={p.opportunity_types || []} />
        <label className="flex items-center gap-2 font-normal">
          <input type="checkbox" name="india_eligible_only" defaultChecked={Boolean(p.india_eligible_only)} />
          Only show programmes open to Indian applicants in my recommendations
        </label>
      </fieldset>
      <fieldset id="alerts" className="space-y-3">
        <legend className="text-[16px] font-extrabold">Push alerts</legend>
        <p className="text-[13px] text-muted">What reaches your phone or computer as a notification. Turn alerts on for this device in the box at the top of this page.</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {ALERT_LEVEL_OPTIONS.map(([k, label, help]) => (
            <label key={k} className="card flex cursor-pointer gap-3 p-3 font-normal has-[:checked]:border-green has-[:checked]:ring-2 has-[:checked]:ring-green/20">
              <input type="radio" name="alert_level" value={k} defaultChecked={(p.alert_level || 'actionable') === k} className="mt-1" />
              <span>
                <span className="block text-[14px] font-bold">{label}</span>
                <span className="block text-[12.5px] text-muted">{help}</span>
              </span>
            </label>
          ))}
        </div>
        <div>
          <div className="mb-2 text-sm font-medium text-ink-2">Categories for “Important” and “Everything”</div>
          <Chips name="alert_categories" options={INTERESTS} selected={p.alert_categories?.length ? p.alert_categories : p.interests || []} />
        </div>
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-ink-2">Alert keywords (up to {MAX_ALERT_KEYWORDS}, separated by commas)</span>
          <textarea name="alert_keywords" rows={2} maxLength={900} defaultValue={(p.alert_keywords || []).join(', ')}
            placeholder="Claude, WhatsApp beta, free credits, Gemini" className="w-full" />
        </label>
      </fieldset>
      <fieldset id="notifications" className="space-y-3">
        <legend className="text-[16px] font-extrabold">Notifications</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {NOTIFY.map(([k, l]) => (
            <label key={k} className="flex items-center gap-2 font-normal">
              <input type="checkbox" name={`notify_${k}`} defaultChecked={Boolean(notify[k])} />
              {l}
            </label>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-4 pt-2">
          <label className="flex items-center gap-2">
            Frequency
            <select name="notification_frequency" defaultValue={p.notification_frequency || 'daily'}>
              <option value="realtime">As it happens</option>
              <option value="daily">Daily digest</option>
              <option value="weekly">Weekly digest</option>
              <option value="off">Off</option>
            </select>
          </label>
          <label className="flex items-center gap-2 font-normal">
            <input type="checkbox" name="email_digest" defaultChecked={Boolean(p.email_digest)} disabled={!emailAvailable} />
            Email me a digest {emailAvailable ? '' : '(email is not configured on this deployment)'}
          </label>
        </div>
        <div>
          <div className="mb-2 text-sm font-medium text-ink-2">Remind me before deadlines</div>
          <div className="flex flex-wrap gap-3">
            {[30, 14, 7, 3, 1].map((d) => (
              <label key={d} className="flex items-center gap-1.5 font-normal">
                <input type="checkbox" name="deadline_reminder_days" value={d} defaultChecked={reminders.includes(d)} />
                {d} day{d > 1 ? 's' : ''}
              </label>
            ))}
          </div>
        </div>
      </fieldset>
      <SubmitButton>Save preferences</SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}
