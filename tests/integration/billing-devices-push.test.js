import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { createUser, db, deleteUsers, ensureCategories, hasTestDb } from './helpers.js';

// Request cookies (device binding) and the push network call are the only fakes.
const { jar, sent } = vi.hoisted(() => ({ jar: new Map(), sent: [] }));
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name) => (jar.has(name) ? { name, value: jar.get(name) } : undefined),
    set: (name, value) => jar.set(name, value),
    delete: (name) => jar.delete(name),
  }),
  headers: async () => new Headers(),
}));
vi.mock('web-push', () => ({
  sendNotification: vi.fn(async (sub, body) => {
    if (sub.endpoint.includes('gone')) throw Object.assign(new Error('Gone'), { statusCode: 410 });
    sent.push({ endpoint: sub.endpoint, payload: JSON.parse(body) });
    return { statusCode: 201 };
  }),
}));

const env = {
  PAYWALL_ENABLED: 'true',
  SESSION_SECRET: 'integration-test-secret-integration-test-secret',
  DEVICE_LIMIT: '',
  NEXT_PUBLIC_VAPID_PUBLIC_KEY: 'test-public',
  VAPID_PRIVATE_KEY: 'test-private',
  VAPID_SUBJECT: 'https://example.test/contact',
};

describe.skipIf(!hasTestDb)('billing, devices and push (integration)', () => {
  let sql, closeDb;
  const users = [];
  const saved = {};
  const tag = randomUUID().slice(0, 8);

  beforeAll(async () => {
    for (const [k, v] of Object.entries(env)) {
      saved[k] = process.env[k];
      process.env[k] = v;
    }
    const mod = await db();
    sql = mod.getSql();
    closeDb = mod.closeDb;
    await ensureCategories(sql);
  });

  afterAll(async () => {
    await sql`delete from stories where slug like ${`itest-${tag}-%`}`;
    await deleteUsers(sql, users);
    for (const [k, v] of Object.entries(saved)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    await closeDb?.();
  });

  const newUser = async (role) => {
    const id = await createUser(sql, role);
    users.push(id);
    return id;
  };

  describe('webhooks', () => {
    let handleWebhook, readingAccess;
    beforeAll(async () => {
      vi.stubEnv('DODO_PRODUCT_MONTHLY', 'pdt_x');
      ({ handleWebhook } = await import('../../lib/billing/webhook.js'));
      ({ readingAccess } = await import('../../lib/billing/access.js'));
    });
    afterAll(() => vi.unstubAllEnvs());
    const ev = (type, data, timestamp) => ({ type, timestamp, data });
    const sub = (userId, over = {}) => ({
      subscription_id: `sub_${userId.slice(0, 8)}`,
      status: 'active',
      product_id: 'pdt_x',
      next_billing_date: new Date(Date.now() + 30 * 86400000).toISOString(),
      cancel_at_next_billing_date: false,
      customer: { customer_id: `cus_${userId.slice(0, 8)}`, email: `itest-${userId}@example.test` },
      metadata: { user_id: userId },
      ...over,
    });

    it('activates access once, ignores duplicates and stale events', async () => {
      const u = await newUser();
      const reader = { id: u, role: 'reader' };
      // New account: the free days, with nothing to pay first. Alerts go to these readers too.
      expect(await readingAccess(reader)).toMatchObject({ ok: true, reason: 'trial', trial: { daysLeft: 7 } });
      const { freeDaysSql } = await import('../../lib/billing/access.js');
      const inSql = async () => (await sql`select ${freeDaysSql(sql)} as free from profiles pr left join subscriptions sb on sb.user_id = pr.id where pr.id = ${u}`)[0].free;
      expect(await inSql()).toBe(true);

      const t1 = new Date(Date.now() - 60_000).toISOString();
      const t0 = new Date(Date.now() - 120_000).toISOString();
      expect(await handleWebhook(sql, { id: `wh_${u}_1`, event: ev('subscription.active', sub(u), t1) })).toMatchObject({ result: 'applied' });
      expect(await handleWebhook(sql, { id: `wh_${u}_1`, event: ev('subscription.active', sub(u), t1) })).toEqual({ result: 'duplicate' });
      expect((await readingAccess(reader)).reason).toBe('subscribed');

      // An older "expired" event delivered late must not undo the newer activation.
      expect(await handleWebhook(sql, { id: `wh_${u}_0`, event: ev('subscription.expired', sub(u, { status: 'expired' }), t0) })).toEqual({ result: 'stale' });
      expect((await readingAccess(reader)).ok).toBe(true);

      const t2 = new Date().toISOString();
      await handleWebhook(sql, { id: `wh_${u}_2`, event: ev('subscription.expired', sub(u, { status: 'expired' }), t2) });
      expect((await readingAccess(reader)).reason).toBe('lapsed');
      expect(await inSql()).toBe(false);
    });

    it('keeps access after cancelling until the period end', async () => {
      const u = await newUser();
      const end = new Date(Date.now() + 5 * 86400000).toISOString();
      await handleWebhook(sql, { id: `wh_${u}_c`, event: ev('subscription.cancelled', sub(u, { status: 'cancelled', next_billing_date: end }), new Date().toISOString()) });
      const access = await readingAccess({ id: u, role: 'reader' });
      expect(access.ok).toBe(true);
      expect(access.subscription.status).toBe('cancelled');
    });

    it('a late event from an old subscription does not replace an active one', async () => {
      const u = await newUser();
      await handleWebhook(sql, { id: `wh_${u}_new`, event: ev('subscription.active', sub(u, { subscription_id: `sub_new_${tag}` }), new Date().toISOString()) });
      const res = await handleWebhook(sql, { id: `wh_${u}_old`, event: ev('subscription.expired', sub(u, { subscription_id: `sub_old_${tag}`, status: 'expired' }), new Date().toISOString()) });
      expect(res).toEqual({ result: 'superseded' });
      const [row] = await sql`select subscription_id, status from subscriptions where user_id = ${u}`;
      expect(row).toEqual({ subscription_id: `sub_new_${tag}`, status: 'active' });
    });

    it('matches by email when metadata is missing, and logs unknown payers without a row', async () => {
      const u = await newUser();
      const res = await handleWebhook(sql, { id: `wh_${u}_e`, event: ev('subscription.active', sub(u, { metadata: {} }), new Date().toISOString()) });
      expect(res.result).toBe('applied');
      const stranger = await handleWebhook(sql, {
        id: `wh_stranger_${tag}`,
        event: ev('subscription.active', { ...sub(randomUUID()), metadata: {}, customer: { customer_id: `cus_none_${tag}`, email: `nobody-${tag}@example.test` } }, new Date().toISOString()),
      });
      expect(stranger).toEqual({ result: 'unmatched' });
      const [{ n }] = await sql`select count(*)::int as n from billing_events where id = ${`wh_stranger_${tag}`}`;
      expect(n).toBe(1);
    });

    it('a subscription to another product in the Dodo account never unlocks RocNews', async () => {
      const u = await newUser();
      const res = await handleWebhook(sql, { id: `wh_${u}_other`, event: ev('subscription.active', sub(u, { product_id: 'pdt_cheap_other' }), new Date().toISOString()) });
      expect(res).toEqual({ result: 'unknown_product' });
      expect((await readingAccess({ id: u, role: 'reader' })).reason).toBe('trial');
      const [{ n }] = await sql`select count(*)::int as n from billing_events where id = ${`wh_${u}_other`}`;
      expect(n).toBe(1);
    });

    it('records payment events but ignores them for access', async () => {
      expect(await handleWebhook(sql, { id: `wh_pay_${tag}`, event: ev('payment.succeeded', { payment_id: 'pay_1' }, new Date().toISOString()) })).toMatchObject({ result: 'ignored' });
    });

    it('staff read without a subscription', async () => {
      const admin = await newUser('admin');
      expect((await readingAccess({ id: admin, role: 'admin' })).reason).toBe('staff');
    });
  });

  describe('one device per account', () => {
    let registerDevice, releaseDevice, deviceState, currentDeviceId;
    beforeAll(async () => {
      ({ registerDevice, releaseDevice, deviceState, currentDeviceId } = await import('../../lib/auth/devices.js'));
    });
    beforeEach(() => jar.clear());

    it('a new device signs the old one out; the same browser can sign back in freely', async () => {
      const u = await newUser();
      const reader = { id: u, role: 'reader' };
      const a = await registerDevice(u, { userAgent: 'Mozilla/5.0 (Linux; Android 15) Chrome/140' });
      expect(a).toMatchObject({ ok: true, replaced: 0 });
      const phoneCookie = new Map(jar);
      expect(await deviceState(reader)).toBe('ok');

      // Sign out and back in on the same phone: same device, no switch used.
      await releaseDevice(u);
      const again = await registerDevice(u);
      expect(again).toMatchObject({ ok: true, deviceId: a.deviceId, kept: true });

      jar.clear(); // a laptop
      expect(await deviceState(reader)).toBe('missing');
      const b = await registerDevice(u, { userAgent: 'Mozilla/5.0 (Windows NT 10.0) Edg/140' });
      expect(b).toMatchObject({ ok: true, replaced: 1 });
      expect(await currentDeviceId(u)).toBe(b.deviceId);

      // Back on the phone: it was signed out by the laptop.
      jar.clear();
      for (const [k, v] of phoneCookie) jar.set(k, v);
      expect(await deviceState(reader)).toBe('revoked');
      const [{ n }] = await sql`select count(*)::int as n from user_devices where user_id = ${u} and revoked_at is null`;
      expect(n).toBe(1);
    });

    it('allows five new devices in 30 days, then refuses with the next date', async () => {
      const u = await newUser();
      for (let i = 0; i < 5; i += 1) {
        jar.clear();
        expect((await registerDevice(u)).ok).toBe(true);
      }
      jar.clear();
      const sixth = await registerDevice(u);
      expect(sixth.ok).toBe(false);
      expect(sixth.error).toBe('limit');
      expect(new Date(sixth.nextAt).getTime()).toBeGreaterThan(Date.now() + 29 * 86400000);
    });

    it('switching device removes the old device’s push subscription', async () => {
      const u = await newUser();
      const a = await registerDevice(u);
      await sql`insert into push_subscriptions (user_id, device_id, endpoint, p256dh, auth) values (${u}, ${a.deviceId}, ${`https://push.example/${u}`}, 'k', 'a')`;
      jar.clear();
      await registerDevice(u);
      const [{ n }] = await sql`select count(*)::int as n from push_subscriptions where user_id = ${u}`;
      expect(n).toBe(0);
    });

    it('staff are exempt', async () => {
      const admin = await newUser('editor');
      expect(await registerDevice(admin)).toMatchObject({ ok: true, deviceId: null });
      expect(await deviceState({ id: admin, role: 'editor' })).toBe('exempt');
    });
  });

  describe('set-up before reading', () => {
    let setupState, SETUP_SINCE;
    beforeAll(async () => {
      ({ setupState, SETUP_SINCE } = await import('../../lib/setup.js'));
    });

    // Sets when the reader last saved choices (the table's trigger would stamp the current time).
    const savedAt = (id, at) => sql.begin(async (tx) => {
      await tx`set local session_replication_role = replica`;
      await tx`update user_preferences set updated_at = ${at}::timestamptz where user_id = ${id}`;
    });
    const before = () => new Date(Date.parse(SETUP_SINCE) - 86_400_000).toISOString();
    const after = () => new Date(Date.parse(SETUP_SINCE) + 60_000).toISOString();

    it('asks for choices, then notifications, until both are done', async () => {
      jar.clear();
      const id = await newUser();
      expect(await setupState({ id, onboarded: false })).toEqual({ choose: true, alerts: true, done: false });

      // Choices saved before the set-up existed are asked again once.
      await savedAt(id, before());
      expect((await setupState({ id, onboarded: true })).choose).toBe(true);

      await savedAt(id, after());
      expect(await setupState({ id, onboarded: true })).toEqual({ choose: false, alerts: true, done: false });

      await sql`insert into push_subscriptions (user_id, endpoint, p256dh, auth) values (${id}, ${`https://push.example/setup-${id}`}, 'k', 'a')`;
      expect((await setupState({ id, onboarded: true })).done).toBe(true);
    });

    it('a browser that cannot show notifications can finish without them', async () => {
      jar.clear();
      const id = await newUser();
      await savedAt(id, after());
      jar.set('rn_setup_nopush', '1');
      expect(await setupState({ id, onboarded: true })).toEqual({ choose: false, alerts: false, done: true });
      jar.clear();
    });
  });

  describe('alerts and push', () => {
    let runStoryNotifications, runPushAlerts;
    beforeAll(async () => {
      ({ runStoryNotifications } = await import('../../lib/notifications/index.js'));
      ({ runPushAlerts } = await import('../../lib/push/alerts.js'));
    });

    const story = async (slug, headline, { category = 'ai', signals = [], importance = 40 } = {}) => {
      const [s] = await sql`
        insert into stories (slug, headline, title_norm, category, first_published_at, last_source_at, status, signals, importance)
        values (${`itest-${tag}-${slug}`}, ${headline}, ${slug}, ${category}, now(), now(), 'published', ${signals}, ${importance}) returning id`;
      return s.id;
    };
    const subscribe = async (u) => {
      await sql`insert into subscriptions (user_id, provider, subscription_id, status, current_period_end)
        values (${u}, 'manual', ${`sub_${u}`}, 'active', now() + interval '30 days')`;
    };

    const lapse = async (u) => {
      await sql`insert into subscriptions (user_id, provider, subscription_id, status, current_period_end)
        values (${u}, 'manual', ${`sub_${u}`}, 'expired', now() - interval '1 day')`;
    };

    it('creates keyword and act-now alerts for readers with access only, then pushes each one', async () => {
      const payer = await newUser();
      const free = await newUser(); // in the free days
      const ended = await newUser();
      await subscribe(payer);
      await lapse(ended);
      for (const u of [payer, free, ended]) {
        await sql`update user_preferences set alert_keywords = ${[`Zorblax${tag}`]}, alert_categories = '{ai}', alert_level = 'actionable' where user_id = ${u}`;
      }
      await story('kw', `Zorblax${tag} ships a new API`, { category: 'developers' });
      await story('act', `Free credits for builders ${tag}`, { signals: ['credits', 'actionable'] });
      await story('act-other', `Free stickers ${tag}`, { category: 'devices', signals: ['free', 'actionable'] });

      await runStoryNotifications();
      const mine = await sql`select kind, title, body from notifications where user_id = ${payer} and title like ${`%${tag}%`} order by kind`;
      expect(mine.map((n) => n.kind)).toEqual(['actionable', 'keyword']); // devices story filtered by alert categories
      expect(mine.find((n) => n.kind === 'keyword').body).toBe(`Matches “Zorblax${tag}”`);
      expect(mine.find((n) => n.kind === 'actionable').body).toBe('Free credits');
      const count = async (u) => (await sql`select count(*)::int as n from notifications where user_id = ${u} and title like ${`%${tag}%`}`)[0].n;
      expect(await count(free)).toBe(2);
      expect(await count(ended)).toBe(0);

      await sql`insert into push_subscriptions (user_id, endpoint, p256dh, auth, created_at) values (${payer}, ${`https://push.example/ok-${payer}`}, 'k', 'a', now() - interval '1 hour')`;
      sent.length = 0;
      await runPushAlerts();
      const mineSent = sent.filter((s) => s.endpoint.endsWith(payer));
      // Each alert is its own notification; the most important is sent last, so it shows on top.
      expect(mineSent).toHaveLength(2);
      expect(mineSent.map((m) => m.payload.title).sort()).toEqual([`Free credits for builders ${tag}`, `Zorblax${tag} ships a new API`]);
      expect(mineSent.every((m) => m.payload.count === 1)).toBe(true);
      const [{ n: unpushed }] = await sql`select count(*)::int as n from notifications where user_id = ${payer} and pushed_at is null`;
      expect(unpushed).toBe(0);

      // Nothing new: no second push.
      sent.length = 0;
      await runPushAlerts();
      expect(sent.filter((s) => s.endpoint.endsWith(payer))).toHaveLength(0);
    });

    it('breaking news and followed companies stay inside the reader’s topics; alert words match any topic', async () => {
      const u = await newUser();
      await subscribe(u);
      await sql`update user_preferences set interests = '{security}', alert_categories = '{security}',
        alert_keywords = ${[`Quuxly${tag}`]}, alert_level = 'everything' where user_id = ${u}`;
      const offTopic = await story('brk-off', `Breaking chip deal ${tag}`, { category: 'ai' });
      const onTopic = await story('brk-on', `Breaking breach ${tag}`, { category: 'security' });
      await sql`update stories set is_breaking = true, publisher_count = 5 where id = any(${[offTopic, onTopic]}::uuid[])`;
      await story('kw-off', `Quuxly${tag} raises money`, { category: 'startups' });
      const [ent] = await sql`insert into entities (slug, name, kind) values (${`itest-${tag}-co`}, ${`Co ${tag}`}, 'company') returning id`;
      await sql`insert into follows (user_id, entity_id) values (${u}, ${ent.id})`;
      const followedOff = await story('fol-off', `Co ${tag} opens an office`, { category: 'industry' });
      const followedOn = await story('fol-on', `Co ${tag} patches a flaw`, { category: 'security' });
      await sql`insert into story_entities (story_id, entity_id) values (${followedOff}, ${ent.id}), (${followedOn}, ${ent.id})`;

      await runStoryNotifications();
      const mine = await sql`select kind, title from notifications where user_id = ${u} and title like ${`%${tag}%`} order by title`;
      expect(mine.map((n) => `${n.kind}: ${n.title}`)).toEqual([
        `breaking: Breaking breach ${tag}`,
        `followed_entity: Co ${tag} patches a flaw`,
        `keyword: Quuxly${tag} raises money`,
      ]);
      // These stories would otherwise count as new for the readers of the tests below.
      await sql`delete from stories where slug = any(${['brk-off', 'brk-on', 'kw-off', 'fol-off', 'fol-on'].map((s) => `itest-${tag}-${s}`)})`;
      await sql`delete from entities where id = ${ent.id}`;
    });

    it('"important" readers also get top stories in their categories; gone endpoints are removed', async () => {
      const u = await newUser();
      await subscribe(u);
      await sql`update user_preferences set alert_level = 'important', alert_categories = '{security}' where user_id = ${u}`;
      await sql`insert into push_subscriptions (user_id, endpoint, p256dh, auth, created_at) values
        (${u}, ${`https://push.example/ok-${u}`}, 'k', 'a', now() - interval '1 hour'),
        (${u}, ${`https://push.example/gone-${u}`}, 'k', 'a', now() - interval '1 hour')`;
      await story('sec-major', `Major breach ${tag}`, { category: 'security', importance: 80 });
      await story('sec-minor', `Minor patch ${tag}`, { category: 'security', importance: 20 });
      await story('ai-major', `Big AI news ${tag}`, { category: 'ai', importance: 90 });
      sent.length = 0;
      await runPushAlerts();
      const mine = sent.filter((s) => s.endpoint.endsWith(u));
      expect(mine).toHaveLength(1);
      expect(mine[0].payload.title).toBe(`Major breach ${tag}`);
      expect(mine[0].payload.count).toBe(1);
      const left = await sql`select endpoint from push_subscriptions where user_id = ${u}`;
      expect(left.map((r) => r.endpoint)).toEqual([`https://push.example/ok-${u}`]);
    });

    it('"everything" readers get new stories one per run, oldest first, never the same one twice', async () => {
      const u = await newUser();
      await subscribe(u);
      await sql`update user_preferences set alert_level = 'everything', alert_categories = '{tools}' where user_id = ${u}`;
      await sql`insert into push_subscriptions (user_id, endpoint, p256dh, auth) values (${u}, ${`https://push.example/ok-${u}`}, 'k', 'a')`;
      for (const n of [1, 2, 3]) await story(`drip-${n}`, `Tool story ${n} ${tag}`, { category: 'tools' });
      const runs = [];
      for (let i = 0; i < 5; i++) {
        sent.length = 0;
        await runPushAlerts();
        runs.push(sent.filter((x) => x.endpoint.endsWith(u)).map((m) => m.payload.title));
      }
      expect(runs).toEqual([[`Tool story 1 ${tag}`], [`Tool story 2 ${tag}`], [`Tool story 3 ${tag}`], [], []]);
    });

    it('the every-minute job skips quiet minutes but not stories held back', async () => {
      const future = sql`now() + interval '10 minutes'`;
      const [quiet] = await sql`insert into job_runs (job, status, trigger, started_at, finished_at, stats)
        values ('push', 'succeeded', 'test', ${future}, ${future}, ${sql.json({ held: 0 })}) returning id`;
      try {
        expect(await runPushAlerts({ skipWhenQuiet: true })).toEqual({ quiet: true, held: 0 });
        await sql`update job_runs set stats = ${sql.json({ held: 2 })} where id = ${quiet.id}`;
        expect((await runPushAlerts({ skipWhenQuiet: true })).quiet).toBeUndefined();
      } finally {
        await sql`delete from job_runs where id = ${quiet.id}`;
      }
    });

    it('greets readers with access once on a special day, and dresses that day’s alerts', async () => {
      const { runSpecialDayGreeting } = await import('../../lib/notifications/index.js');
      const reader = await newUser();
      const ended = await newUser();
      await subscribe(reader);
      await sql`insert into subscriptions (user_id, provider, subscription_id, status, current_period_end)
        values (${ended}, 'manual', ${`sub_${ended}`}, 'expired', now() - interval '1 day')`;
      await sql`insert into push_subscriptions (user_id, endpoint, p256dh, auth) values (${reader}, ${`https://push.example/ok-${reader}`}, 'k', 'a')`;
      const count = async (u) => (await sql`select count(*)::int as n from notifications where user_id = ${u} and dedupe_key = 'day:christmas:2030'`)[0].n;
      try {
        expect(await runSpecialDayGreeting({ now: new Date('2030-12-24T06:30:00Z') })).toBe(0);
        const christmas = new Date('2030-12-25T06:30:00Z');
        expect(await runSpecialDayGreeting({ now: christmas })).toBeGreaterThan(0);
        expect(await runSpecialDayGreeting({ now: christmas })).toBe(0);
        expect(await count(reader)).toBe(1);
        expect(await count(ended)).toBe(0);
        const { dressPush, specialDay } = await import('../../lib/special-days.js');
        sent.length = 0;
        await runPushAlerts();
        const push = sent.find((s) => s.endpoint.endsWith(reader) && s.payload.url === '/?wish=christmas');
        expect(push.payload.title).toBe('🎄 Merry Christmas');
        expect(dressPush(push.payload, specialDay(christmas))).toMatchObject({ icon: '/icons/days/christmas.png', tune: 'christmas' });
      } finally {
        await sql`delete from notifications where dedupe_key = 'day:christmas:2030'`;
      }
    });

    it('no push for lapsed readers or level "off"', async () => {
      const lapsed = await newUser();
      const off = await newUser();
      await lapse(lapsed);
      await subscribe(off);
      await sql`update user_preferences set alert_level = 'off' where user_id = ${off}`;
      for (const u of [lapsed, off]) {
        await sql`insert into push_subscriptions (user_id, endpoint, p256dh, auth) values (${u}, ${`https://push.example/ok-${u}`}, 'k', 'a')`;
        await sql`insert into notifications (user_id, kind, title, dedupe_key) values (${u}, 'breaking', 'Test', ${`t:${u}`})`;
      }
      sent.length = 0;
      await runPushAlerts();
      expect(sent.filter((s) => s.endpoint.endsWith(lapsed) || s.endpoint.endsWith(off))).toHaveLength(0);
    });
  });
});
