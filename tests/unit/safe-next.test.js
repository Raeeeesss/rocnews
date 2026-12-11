import { describe, expect, it } from 'vitest';
import { safeNext } from '@/lib/auth/index.js';

describe('safeNext (open-redirect guard)', () => {
  it('allows same-origin paths only', () => {
    expect(safeNext('/bookmarks?x=1')).toBe('/bookmarks?x=1');
    for (const bad of ['https://evil.example', '//evil.example', '/\\evil.example', 'javascript:alert(1)', '', null, undefined, 42]) {
      expect(safeNext(bad)).toBe('/');
    }
    expect(safeNext('//x', '/home')).toBe('/home');
    expect(safeNext('/' + 'a'.repeat(900)).length).toBe(500);
  });
});
