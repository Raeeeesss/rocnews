import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { GET } from '@/app/auth/confirm/route.js';

const saved = {};
beforeAll(() => {
  for (const k of ['NEXT_PUBLIC_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY']) saved[k] = process.env[k];
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://project.supabase.example';
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test';
});
afterAll(() => {
  for (const [k, v] of Object.entries(saved)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
});

describe('email links (/auth/confirm)', () => {
  it('hands a link that brings the session after "#" to /auth/finish, keeping where it goes', async () => {
    const res = await GET(new Request('https://www.rocnews.org/auth/confirm?next=%2Faccount%2Fpassword'));
    const to = new URL(res.headers.get('location'));
    expect(to.pathname).toBe('/auth/finish');
    expect(to.searchParams.get('next')).toBe('/account/password');
  });
  it('hands an expired or used link to /auth/finish with the reason', async () => {
    const res = await GET(new Request('https://www.rocnews.org/auth/confirm?next=%2F&error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired'));
    const to = new URL(res.headers.get('location'));
    expect(to.pathname).toBe('/auth/finish');
    expect(to.searchParams.get('error_code')).toBe('otp_expired');
  });
});
