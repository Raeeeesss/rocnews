export default function manifest() {
  return {
    name: 'RocNews',
    short_name: 'RocNews',
    description: 'Know What Matters. Before You Miss It.',
    start_url: '/',
    display: 'standalone',
    background_color: '#faf8f3',
    theme_color: '#faf8f3',
    icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' }],
  };
}
