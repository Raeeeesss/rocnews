export default function manifest() {
  return {
    id: '/',
    name: 'RocNews — Tech news before you miss it',
    short_name: 'RocNews',
    description: 'AI, apps, developer and security news the moment it breaks, plus free credits, betas and programmes you can act on.',
    start_url: '/?source=pwa',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#ffffff',
    theme_color: '#ffffff',
    categories: ['news', 'productivity'],
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [
      { name: 'Act now', short_name: 'Act now', url: '/opportunities', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
      { name: 'Live feed', short_name: 'Live', url: '/latest', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
      { name: 'Alerts', short_name: 'Alerts', url: '/notifications', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
    ],
  };
}
