import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  verifyOtp: vi.fn(),
  updateUser: vi.fn(),
  resetPasswordForEmail: vi.fn(),
  registerDevice: vi.fn(),
}));

vi.mock('next/headers', () => ({ headers: async () => new Headers({ 'user-agent': 'test' }), cookies: async () => ({ getAll: () => [], set() {} }) }));
vi.mock('next/navigation', () => ({
  redirect: (to) => {
    throw Object.assign(new Error('NEXT_REDIRECT'), { to });
  },
}));
vi.mock('@/lib/env', async (importOriginal) => ({ ...(await importOriginal()), authProvider: () => 'supabase' }));
vi.mock('@/lib/security/rate-limit', () => ({ clientIp: async () => '203.0.113.9', rateLimit: async () => true }));
vi.mock('@/lib/auth/devices', () => ({ DEVICE_SWITCH_LIMIT: 5, registerDevice: h.registerDevice, releaseDevice: async () => {} }));
vi.mock('@/lib/auth', () => ({
  authCallbackUrl: (next) => `https://www.rocnews.org/auth/confirm?next=${encodeURIComponent(next)}`,
  getCurrentUser: async () => null,
  getSession: async () => ({}),
  localChangePassword: async () => ({ ok: false }),
  localSignIn: async () => ({ ok: false }),
  localSignUp: async () => ({ ok: false }),
  safeNext: (n, f) => n || f,
  signOutCurrent: async () => {},
  supabaseConfigured: () => true,
  supabaseLinkClient: () => ({ auth: { resetPasswordForEmail: h.resetPasswordForEmail } }),
  supabaseServer: async () => ({ auth: { verifyOtp: h.verifyOtp, updateUser: h.updateUser, signOut: async () => ({}) } }),
}));

const { forgotPasswordAction, resetPasswordWithCodeAction } = await import('@/app/actions/auth.js');

const form = (fields) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.set(k, v);
  return fd;
};
const PW = 'a-new-password-1';

beforeEach(() => {
  vi.clearAllMocks();
  h.registerDevice.mockResolvedValue({ ok: true });
  h.updateUser.mockResolvedValue({ data: {}, error: null });
  h.resetPasswordForEmail.mockResolvedValue({ data: {}, error: null });
});

describe('password reset by code or link', () => {
  it('says the same thing for any address and keeps the address for the code step', async () => {
    const res = await forgotPasswordAction(null, form({ email: 'Reader@Example.com' }));
    expect(res.ok).toBe(true);
    expect(res.email).toBe('reader@example.com');
    expect(typeof res.sentAt).toBe('number');
    h.resetPasswordForEmail.mockResolvedValueOnce({ data: null, error: { status: 429, code: 'over_email_send_rate_limit', message: 'wait' } });
    const again = await forgotPasswordAction(null, form({ email: 'reader@example.com' }));
    expect(again.ok).toBe(true);
    expect(again.message).toBe(res.message);
  });

  it('checks the new password before it uses the code', async () => {
    const res = await resetPasswordWithCodeAction(null, form({ email: 'reader@example.com', code: '123456', password: PW, confirm: 'something-else-1' }));
    expect(res.ok).toBe(false);
    expect(h.verifyOtp).not.toHaveBeenCalled();
  });

  it('turns down a wrong or used code without changing the password', async () => {
    h.verifyOtp.mockResolvedValue({ data: {}, error: { code: 'otp_expired', message: 'Token has expired or is invalid' } });
    const res = await resetPasswordWithCodeAction(null, form({ email: 'reader@example.com', code: '000000', password: PW, confirm: PW }));
    expect(res.ok).toBe(false);
    expect(res.error).toMatch(/newest email/);
    expect(h.updateUser).not.toHaveBeenCalled();
  });

  it('sets the new password with the code from the email, spaces allowed', async () => {
    h.verifyOtp.mockResolvedValue({ data: { user: { id: 'u1' }, session: {} }, error: null });
    const res = await resetPasswordWithCodeAction(null, form({ email: 'reader@example.com', code: '123 456', password: PW, confirm: PW }));
    expect(h.verifyOtp).toHaveBeenCalledWith({ type: 'recovery', email: 'reader@example.com', token: '123456' });
    expect(h.updateUser).toHaveBeenCalledWith({ password: PW });
    expect(h.registerDevice).toHaveBeenCalled();
    expect(res).toMatchObject({ ok: true, done: true });
  });

  it('sets the new password with the link from the email', async () => {
    h.verifyOtp.mockResolvedValue({ data: { user: { id: 'u1' }, session: {} }, error: null });
    const tokenHash = 'a'.repeat(56);
    const res = await resetPasswordWithCodeAction(null, form({ token_hash: tokenHash, password: PW, confirm: PW }));
    expect(h.verifyOtp).toHaveBeenCalledWith({ type: 'recovery', token_hash: tokenHash });
    expect(res).toMatchObject({ ok: true, done: true });
  });

  it('still changes the password when this device cannot be added, and says why', async () => {
    h.verifyOtp.mockResolvedValue({ data: { user: { id: 'u1' }, session: {} }, error: null });
    h.registerDevice.mockResolvedValue({ ok: false, nextAt: new Date('2027-01-05T00:00:00Z') });
    const res = await resetPasswordWithCodeAction(null, form({ email: 'reader@example.com', code: '123456', password: PW, confirm: PW }));
    expect(h.updateUser).toHaveBeenCalled();
    expect(res.ok).toBe(true);
    expect(res.message).toMatch(/^Your password is changed\. .*limit/);
  });

  it('sends the reader to choose again when the new password is their old one', async () => {
    h.verifyOtp.mockResolvedValue({ data: { user: { id: 'u1' }, session: {} }, error: null });
    h.updateUser.mockResolvedValue({ data: null, error: { code: 'same_password', message: 'same' } });
    await expect(resetPasswordWithCodeAction(null, form({ email: 'reader@example.com', code: '123456', password: PW, confirm: PW }))).rejects.toMatchObject({
      to: '/account/password?problem=same',
    });
  });
});
