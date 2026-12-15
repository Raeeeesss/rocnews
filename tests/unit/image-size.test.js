import { describe, expect, it } from 'vitest';
import { IMAGE_WIDTHS, resizedImage, resizedSrcSet } from '../../lib/image-size.js';

describe('story pictures at the size they are shown', () => {
  const src = 'https://images.example.com/photo.jpg?w=2000&q=90';

  it('asks wsrv.nl for a WebP of the given width that falls back to the original', () => {
    const u = new URL(resizedImage(src, 360));
    expect(u.origin).toBe('https://wsrv.nl');
    expect(u.searchParams.get('url')).toBe(src);
    expect(u.searchParams.get('w')).toBe('360');
    expect(u.searchParams.get('output')).toBe('webp');
    expect(u.searchParams.get('default')).toBe('1');
    expect(u.searchParams.has('we')).toBe(true);
  });

  it('lists every width in srcSet', () => {
    const set = resizedSrcSet(src);
    expect(set.split(', ')).toHaveLength(IMAGE_WIDTHS.length);
    expect(set).toContain(' 240w');
    expect(set).toContain(' 1280w');
  });

  it('leaves pictures that are not web addresses alone', () => {
    expect(resizedImage('/icons/icon-192.png', 360)).toBe('/icons/icon-192.png');
    expect(resizedImage('data:image/png;base64,AAAA', 360)).toBe('data:image/png;base64,AAAA');
    expect(resizedSrcSet('/icons/icon-192.png')).toBeUndefined();
    expect(resizedImage(null, 360)).toBeNull();
  });
});
