import { describe, expect, it } from 'vitest';
import { jsonLd, siteJsonLd } from '../../lib/structured-data.js';

describe('structured data', () => {
  it('names the site, its logo and its maker', () => {
    const [site, org] = JSON.parse(siteJsonLd('https://www.rocnews.org'))['@graph'];
    expect(site).toMatchObject({ '@type': 'WebSite', name: 'RocNews', url: 'https://www.rocnews.org/' });
    expect(org.logo.url).toBe('https://www.rocnews.org/icons/icon-512.png');
    expect(org.parentOrganization.name).toBe('Rocduert');
  });

  it('cannot be used to close the script it sits in', () => {
    expect(jsonLd({ a: '</script>' })).not.toContain('</');
  });
});
