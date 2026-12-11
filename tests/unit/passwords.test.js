import { describe, expect, it } from 'vitest';
import { hashPassword, passwordProblem, verifyPassword } from '@/lib/auth/password.js';

describe('local passwords', () => {
  it('hashes with scrypt and verifies (NFKC-normalised)', async () => {
    const h = await hashPassword('correct-horse-battery-9');
    expect(h).toMatch(/^scrypt\$16384\$8\$1\$/);
    expect(await verifyPassword('correct-horse-battery-9', h)).toBe(true);
    expect(await verifyPassword('wrong-password-123', h)).toBe(false);
    expect(await verifyPassword('x', 'not-a-hash')).toBe(false);
    const h2 = await hashPassword('ｐａｓｓｗｏｒｄ１２３４');
    expect(await verifyPassword('password1234', h2)).toBe(true);
  });

  it('enforces the minimum policy', () => {
    expect(passwordProblem('short')).toMatch(/10/);
    expect(passwordProblem('aaaaaaaaaaaa')).toMatch(/predictable/);
    expect(passwordProblem('x'.repeat(201))).toMatch(/200/);
    expect(passwordProblem('a-reasonable-pass')).toBeNull();
  });
});
