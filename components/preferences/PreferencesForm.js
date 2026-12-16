'use client';

import { useActionState } from 'react';
import { savePreferences } from '@/app/actions/user';
import { FormMessage, SubmitButton } from '@/components/ui/Forms';
import { SettingsChoice, SettingsDetails, SettingsGroup, SettingsSwitch, TOPIC_ICON } from '@/components/ui/Settings';
import {
  ALERT_LEVEL_OPTIONS, MAX_ALERT_KEYWORDS, NOTIFY_DEFAULTS, NOTIFY_GROUPS, OPPORTUNITY_TYPE_OPTIONS, REGION_OPTIONS,
} from '@/lib/personalization/options';

const LEVEL_ICON = {
  everything: ['notifications_active', 'red'],
  important: ['local_fire_department', 'orange'],
  actionable: ['bolt', 'amber'],
  off: ['notifications_off', 'gray'],
};

/** Small heading inside "More settings". */
function SubHeading({ children }) {
  return <h3 className="mb-1 mt-5 text-[12.5px] font-bold uppercase tracking-[0.08em] text-muted first:mt-0">{children}</h3>;
}

/**
 * Settings → Notifications & topics: the topics (which drive both the feed and
 * the notifications), how many notifications, alert words, and the rarely used
 * settings folded under "More settings".
 * @param {{prefs: object|null, topics: Array<[string, string, string]>, emailAvailable: boolean}} props
 */
export default function PreferencesForm({ prefs, topics, emailAvailable }) {
  const p = prefs || {};
  const chosen = p.interests?.length ? p.interests : p.alert_categories || [];
  const notify = { ...NOTIFY_DEFAULTS, ...(p.notify || {}) };
  const reminders = p.deadline_reminder_days || [7, 1];
  const level = p.alert_level || 'everything';
  const email = !p.email_digest ? 'off' : p.notification_frequency === 'weekly' ? 'weekly' : 'daily';
  // The result lives here (not inside the keyed <form>) so the confirmation survives the
  // remount that resets the uncontrolled inputs once the saved settings come back.
  const [state, formAction] = useActionState(savePreferences, null);
  return (
    <form action={formAction} className="space-y-9" key={JSON.stringify(p.updated_at || '')}>
      <SettingsGroup id="topics" title="Your topics" description="News and notifications come only from the topics you switch on.">
        {topics.map(([key, title, description]) => {
          const [icon, color] = TOPIC_ICON[key] || ['apps', 'ink'];
          return <SettingsSwitch key={key} name="interests" value={key} defaultChecked={chosen.includes(key)} icon={icon} color={color} title={title} help={description} />;
        })}
      </SettingsGroup>

      <SettingsGroup id="alerts" title="How many notifications" description="Only ever for the topics above.">
        {ALERT_LEVEL_OPTIONS.map(([key, title, help]) => {
          const [icon, color] = LEVEL_ICON[key];
          return (
            <SettingsChoice
              key={key}
              name="alert_level"
              value={key}
              defaultChecked={level === key}
              icon={icon}
              color={color}
              title={title}
              help={help}
              badge={key === 'everything' ? 'Recommended' : null}
            />
          );
        })}
      </SettingsGroup>

      <SettingsGroup id="words" title="Alert words" description="Optional. A notification whenever a story mentions one of these words, in any topic.">
        <li className="py-3">
          <label htmlFor="alert_keywords" className="sr-only">
            Alert words, separated by commas (up to {MAX_ALERT_KEYWORDS})
          </label>
          <textarea
            id="alert_keywords"
            name="alert_keywords"
            rows={2}
            maxLength={900}
            defaultValue={(p.alert_keywords || []).join(', ')}
            placeholder="Claude, WhatsApp beta, Nvidia, bitcoin"
            className="w-full"
          />
          <p className="mt-1 text-[12.5px] text-muted">Separate them with commas. Up to {MAX_ALERT_KEYWORDS}.</p>
        </li>
      </SettingsGroup>

      <SettingsGroup id="more" title="More">
        <SettingsDetails icon="tune" color="gray" title="More settings" help="Types of alerts, email, regions, programmes and deadline reminders.">
          <SubHeading>Types of alerts</SubHeading>
          <ul className="divide-y divide-line border-y border-line">
            {NOTIFY_GROUPS.map((g) => (
              <SettingsSwitch key={g.key} name={`notify_${g.key}`} defaultChecked={g.kinds.some((k) => notify[k])} title={g.label} />
            ))}
          </ul>

          {emailAvailable && (
            <>
              <SubHeading>Email summary</SubHeading>
              <ul className="divide-y divide-line border-y border-line">
                {[
                  ['off', 'No email'],
                  ['daily', 'Every day'],
                  ['weekly', 'Every Monday'],
                ].map(([key, title]) => (
                  <SettingsChoice key={key} name="email_summary" value={key} defaultChecked={email === key} title={title} />
                ))}
              </ul>
            </>
          )}

          <SubHeading>Regions</SubHeading>
          <ul className="divide-y divide-line border-y border-line">
            {REGION_OPTIONS.map(([key, title]) => (
              <SettingsSwitch key={key} name="regions" value={key} defaultChecked={(p.regions || []).includes(key)} title={title} />
            ))}
          </ul>

          <SubHeading>Programmes in Act now</SubHeading>
          <div className="grid gap-x-6 sm:grid-cols-2">
            {OPPORTUNITY_TYPE_OPTIONS.map(([key, title]) => (
              <label key={key} className="flex cursor-pointer items-center gap-2.5 py-1.5 text-[14.5px] font-normal text-ink">
                <input type="checkbox" name="opportunity_types" value={key} defaultChecked={(p.opportunity_types || []).includes(key)} className="accent-green" />
                {title}
              </label>
            ))}
          </div>
          <ul className="mt-2 border-y border-line">
            <SettingsSwitch name="india_eligible_only" defaultChecked={Boolean(p.india_eligible_only)} title="Only programmes open to people in India" />
          </ul>

          <SubHeading>Remind me before a deadline</SubHeading>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            {[30, 14, 7, 3, 1].map((d) => (
              <label key={d} className="flex cursor-pointer items-center gap-2 text-[14.5px] font-normal text-ink">
                <input type="checkbox" name="deadline_reminder_days" value={d} defaultChecked={reminders.includes(d)} className="accent-green" />
                {d} day{d > 1 ? 's' : ''} before
              </label>
            ))}
          </div>
        </SettingsDetails>
      </SettingsGroup>

      {/* Stays in reach above the phone tab bar while the lists scroll. */}
      <div className="sticky bottom-[calc(57px+env(safe-area-inset-bottom))] z-10 -mx-4 space-y-2 border-t border-line bg-paper px-4 py-3 sm:-mx-6 sm:px-6 lg:static lg:mx-0 lg:border-0 lg:p-0">
        <FormMessage state={state} />
        <SubmitButton pendingLabel="Saving…" className="btn-primary h-12 w-full !text-[16px] lg:w-auto lg:px-8">
          Save changes
        </SubmitButton>
      </div>
    </form>
  );
}
