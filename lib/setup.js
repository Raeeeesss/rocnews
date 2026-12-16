import { cache } from 'react';
import { cookies } from 'next/headers';
import { getSql } from './db/index.js';
import { currentDeviceId } from './auth/devices.js';

/**
 * The set-up every reader finishes before reading (the owner's rule, 2026-12-14):
 *  1. choose topics and which notifications to get;
 *  2. add RocNews to the Home Screen (phones; checked in the browser, where it
 *     can be seen: notifications are only offered inside the installed app);
 *  3. turn notifications on for this device.
 * Choices saved before SETUP_SINCE are asked again once: first when the set-up
 * began (2026-12-14), then when topics stopped being ticked for the reader and
 * notifications began to follow them only (2026-12-17 IST): every reader, also
 * on an app already on their Home Screen, picks their topics once.
 */
export const SETUP_SINCE = '2026-12-16T18:30:00Z';

/** Set when this browser cannot show notifications at all, so set-up can finish without them. */
export const NO_PUSH_COOKIE = 'rn_setup_nopush';

/**
 * What is left for this reader on this device, memoised per request.
 * @returns {Promise<{choose:boolean, alerts:boolean, done:boolean}>}
 */
export const setupState = cache(async (user) => {
  if (!user) return { choose: false, alerts: false, done: true };
  const sql = getSql();
  const deviceId = await currentDeviceId(user.id);
  const [row] = await sql`
    select p.updated_at as prefs_at,
      exists (
        select 1 from push_subscriptions ps
        where ps.user_id = ${user.id} and (${deviceId}::uuid is null or ps.device_id = ${deviceId}::uuid)
      ) as has_push
    from profiles pr
    left join user_preferences p on p.user_id = pr.id
    where pr.id = ${user.id}`;
  const choose = !user.onboarded || !row?.prefs_at || new Date(row.prefs_at) < new Date(SETUP_SINCE);
  const skipped = (await cookies()).get(NO_PUSH_COOKIE)?.value === '1';
  const alerts = !row?.has_push && !skipped;
  return { choose, alerts, done: !choose && !alerts };
});
