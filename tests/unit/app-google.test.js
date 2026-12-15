import { beforeEach, describe, expect, it, vi } from 'vitest';
import { APP_GOOGLE_COOKIE, APP_GOOGLE_MAX_MS, appGoogleCookieValue, codeChallengeFromUrl, readAppGoogleCookie } from '../../lib/auth/app-google.js';

const CHALLENGE = 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM';

// --- the app's cookies, the database and Supabase are replaced ---------------
const jar = new Map();
const sqlCalls = [];
let sqlResult = [];
let sqlError = null;
let exchange = { error: null };
let device = { ok: true };

vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (k) => (jar.has(k) ? { name: k, value: jar.get(k) } : undefined),
    getAll: () => [...jar].map(([name, value]) => ({ name, value })),
    set: (k, v) => jar.set(k, v),
    delete: (k) => jar.delete(k),
  }),
  headers: async () => new Headers({ 'x-forwarded-for': '203.0.113.9' }),
}));
vi.mock('@/lib/env', async (importOriginal) => ({ ...(await importOriginal()), authProvider: () => 'supabase' }));
vi.mock('@/lib/security/rate-limit', () => ({ clientIp: async () => '203.0.113.9', rateLimit: async () => true }));
vi.mock('@/lib/db', () => ({
  getSql: () => async (strings, ...values) => {
    sqlCalls.push({ text: strings.join('?'), values });
    if (sqlError) throw sqlError;
    return sqlResult;
  },
}));
vi.mock('@/lib/auth', () => ({
  safeNext: (n, f = '/') => (typeof n === 'string' && n.startsWith('/') && !n.startsWith('//') ? n : f),
  supabaseConfigured: () => true,
  supabaseServer: async () => ({ auth: { exchangeCodeForSession: async (code) => ({ ...exchange, code }) } }),
}));
vi.mock('@/lib/auth/link-session', () => ({ claimLinkDevice: async () => device }));

const { POST } = await import('../../app/api/auth/app-google/route.js');
const ask = async () => (await POST(new Request('https://www.rocnews.org/api/auth/app-google', { method: 'POST' }))).json();

describe('Google sign-in in the iPhone app: helpers', () => {
  it('takes the code challenge from Supabase’s authorize address', () => {
    expect(codeChallengeFromUrl(`https://x.supabase.co/auth/v1/authorize?provider=google&code_challenge=${CHALLENGE}&code_challenge_method=s256`)).toBe(CHALLENGE);
    expect(codeChallengeFromUrl('https://x.supabase.co/auth/v1/authorize?provider=google')).toBeNull();
    expect(codeChallengeFromUrl('https://x.supabase.co/?code_challenge=short')).toBeNull();
    expect(codeChallengeFromUrl('not a url')).toBeNull();
  });

  it('keeps a started sign-in for 10 minutes only', () => {
    const now = Date.now();
    const v = appGoogleCookieValue({ challenge: CHALLENGE, next: '/for-you', at: now });
    expect(readAppGoogleCookie(v, now + 60_000)).toEqual({ challenge: CHALLENGE, next: '/for-you', at: now });
    expect(readAppGoogleCookie(v, now + APP_GOOGLE_MAX_MS + 1)).toBeNull();
    expect(readAppGoogleCookie('{"c":"x","t":1}', now)).toBeNull();
    expect(readAppGoogleCookie('garbage', now)).toBeNull();
    expect(readAppGoogleCookie(undefined, now)).toBeNull();
  });
});

describe('Google sign-in in the iPhone app: the app asking whether it is done', () => {
  beforeEach(() => {
    jar.clear();
    sqlCalls.length = 0;
    sqlResult = [];
    sqlError = null;
    exchange = { error: null };
    device = { ok: true };
  });

  it('says expired when this app did not start a sign-in', async () => {
    expect(await ask()).toEqual({ state: 'expired' });
    expect(sqlCalls).toHaveLength(0);
  });

  it('waits while Google has not sent the reader back yet', async () => {
    jar.set(APP_GOOGLE_COOKIE, appGoogleCookieValue({ challenge: CHALLENGE, next: '/' }));
    expect(await ask()).toEqual({ state: 'waiting' });
    expect(sqlCalls[0].text).toContain('from auth.flow_state');
    expect(sqlCalls[0].values).toEqual([CHALLENGE]);
    expect(jar.has(APP_GOOGLE_COOKIE)).toBe(true);
  });

  it('signs the app in with its own verifier once Google is done, then forgets the sign-in', async () => {
    jar.set(APP_GOOGLE_COOKIE, appGoogleCookieValue({ challenge: CHALLENGE, next: '/subscribe' }));
    sqlResult = [{ auth_code: 'code-123' }];
    expect(await ask()).toEqual({ state: 'signed_in', next: '/subscribe' });
    expect(jar.has(APP_GOOGLE_COOKIE)).toBe(false);
  });

  it('never sends the reader off the site', async () => {
    jar.set(APP_GOOGLE_COOKIE, appGoogleCookieValue({ challenge: CHALLENGE, next: '//evil.example' }));
    sqlResult = [{ auth_code: 'code-123' }];
    expect(await ask()).toEqual({ state: 'signed_in', next: '/' });
  });

  it('reports a failed exchange and the monthly device limit', async () => {
    jar.set(APP_GOOGLE_COOKIE, appGoogleCookieValue({ challenge: CHALLENGE, next: '/' }));
    sqlResult = [{ auth_code: 'code-123' }];
    exchange = { error: { message: 'invalid flow state' } };
    expect(await ask()).toEqual({ state: 'failed' });

    jar.set(APP_GOOGLE_COOKIE, appGoogleCookieValue({ challenge: CHALLENGE, next: '/' }));
    exchange = { error: null };
    device = { ok: false, reason: 'device_limit' };
    expect(await ask()).toEqual({ state: 'device_limit' });
  });

  it('says unavailable (not an error page) when the sign-in record cannot be read', async () => {
    jar.set(APP_GOOGLE_COOKIE, appGoogleCookieValue({ challenge: CHALLENGE, next: '/' }));
    sqlError = new Error('permission denied for table flow_state');
    expect(await ask()).toEqual({ state: 'unavailable' });
  });
});
