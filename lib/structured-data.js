/** JSON for a <script type="application/ld+json">; "<" is escaped so no text can close the script. */
export const jsonLd = (data) => JSON.stringify(data).replace(/</g, '\\u003c');

/**
 * Who RocNews is, for search engines, on the public home page: the site's name
 * (Google otherwise prints the bare domain), its logo, and the company behind it,
 * which also tells it apart from other things called RocNews.
 */
export function siteJsonLd(base) {
  return jsonLd({
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebSite', '@id': `${base}/#website`, url: `${base}/`, name: 'RocNews', alternateName: ['Roc News', 'rocnews.org'], inLanguage: 'en', publisher: { '@id': `${base}/#organization` } },
      {
        '@type': 'NewsMediaOrganization',
        '@id': `${base}/#organization`,
        name: 'RocNews',
        url: `${base}/`,
        logo: { '@type': 'ImageObject', url: `${base}/icons/icon-512.png`, width: 512, height: 512 },
        description: 'Technology news from 130 sources, ranked by importance, with the free credits, betas and startup programmes readers can still apply for.',
        parentOrganization: { '@type': 'Organization', name: 'Rocduert', url: 'https://rocduert.com' },
      },
    ],
  });
}
