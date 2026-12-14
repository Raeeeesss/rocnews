/**
 * RocNews icon set: drawn for RocNews on a 24 px grid with 1.75 px round
 * strokes, so every glyph shares one hand. Animated behaviours are CSS
 * classes in globals.css (icon-bell-ring, icon-pop, icon-draw, icon-spin)
 * and respect prefers-reduced-motion.
 */
const PATHS = {
  // ── Interface ──
  search: <><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 4.5 4.5" /></>,
  bell: <g className="bell-body"><path d="M6.2 9.2a5.8 5.8 0 0 1 11.6 0c0 5.3 1.7 7.4 2.4 8.1a.4.4 0 0 1-.3.7H4.1a.4.4 0 0 1-.3-.7c.7-.7 2.4-2.8 2.4-8.1Z" /><path d="M10 21a2.3 2.3 0 0 0 4 0" /><path d="M12 3v.6" /></g>,
  bookmark: <path d="M6.5 4.5A1.5 1.5 0 0 1 8 3h8a1.5 1.5 0 0 1 1.5 1.5V20l-5.5-3.6L6.5 20Z" />,
  play: <path d="M8 5.5v13l10.5-6.5z" />,
  video: <><rect x="3" y="5.5" width="13" height="13" /><path d="m16 10 5-3v10l-5-3z" /></>,
  trend: <><path d="M3 17l6-6 4 4 8-8" /><path d="M15 7h6v6" /></>,
  user: <><circle cx="12" cy="8.5" r="3.8" /><path d="M4.5 20c1.4-3.6 4.2-5.4 7.5-5.4s6.1 1.8 7.5 5.4" /></>,
  ask: <><path d="M20.5 11.6c0 4.5-3.8 8-8.5 8-1.2 0-2.3-.2-3.3-.6L4 20.4l1.3-3.9A7.7 7.7 0 0 1 3.5 11.6c0-4.5 3.8-8 8.5-8s8.5 3.5 8.5 8Z" /><path d="M9.8 9.6a2.3 2.3 0 1 1 3.2 2.1c-.6.3-1 .8-1 1.5" /><path d="M12 15.8h.01" /></>,
  brief: <><path d="M6 3.5h9l3.5 3.5v12.5a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-15a1 1 0 0 1 1-1Z" /><path d="M14.5 3.5V7h4" /><path d="M8.5 11h7M8.5 14.5h7M8.5 18h4" /></>,
  home: <><path d="M3.5 10.6 12 3.8l8.5 6.8" /><path d="M5.5 9.2V20h13V9.2" /><path d="M10 20v-5.5h4V20" /></>,
  bolt: <path d="M13.2 2.8 5.6 13.4h5.6l-1 7.8 7.6-10.6h-5.6Z" />,
  live: <><circle cx="12" cy="12" r="2" /><path d="M8.2 8.2a5.4 5.4 0 0 0 0 7.6M15.8 8.2a5.4 5.4 0 0 1 0 7.6" /><path d="M5.3 5.3a9.5 9.5 0 0 0 0 13.4M18.7 5.3a9.5 9.5 0 0 1 0 13.4" /></>,
  compass: <><circle cx="12" cy="12" r="8.5" /><path d="m15.4 8.6-2 5-4.8 1.8 2-5Z" /></>,
  external: <><path d="M14 4h6v6" /><path d="M20 4 11 13" /><path d="M18.5 13.5V19a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6.5a1 1 0 0 1 1-1h5.5" /></>,
  check: <path d="m5 12.6 4.4 4.4L19 7.4" />,
  // A square alert slip with a tick through it: "mark as read".
  'mark-read': <><path d="M15.5 4H4v16h16V12.5" /><path d="m8 11.2 3.6 3.6L21 5" /></>,
  more: <><circle cx="12" cy="5.5" r="1.25" /><circle cx="12" cy="12" r="1.25" /><circle cx="12" cy="18.5" r="1.25" /></>,
  alert: <><path d="M10.6 4.2 2.9 17.6A1.6 1.6 0 0 0 4.3 20h15.4a1.6 1.6 0 0 0 1.4-2.4L13.4 4.2a1.6 1.6 0 0 0-2.8 0Z" /><path d="M12 9.5v4M12 16.8h.01" /></>,
  info: <><circle cx="12" cy="12" r="8.5" /><path d="M12 11v5M12 8h.01" /></>,
  clock: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  x: <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" />,
  chevron: <path d="m9.5 6 6 6-6 6" />,
  'chevron-down': <path d="m6 9.5 6 6 6-6" />,
  'arrow-right': <><path d="M4.5 12h15" /><path d="m13.5 6 6 6-6 6" /></>,
  menu: <path d="M4 7h16M4 12h16M4 17h10" />,
  filter: <path d="M4 5.5h16l-6.2 7.3v5.4l-3.6 1.8v-7.2Z" />,
  refresh: <><path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3" /><path d="M19.5 4.5v4h-4" /></>,
  shield: <><path d="M12 3.2 5 5.8v5.8c0 4.4 2.9 7.7 7 9.2 4.1-1.5 7-4.8 7-9.2V5.8Z" /><path d="m9 12.2 2.1 2.1 4-4.1" /></>,
  layers: <><path d="m12 3.5 8.5 4.8-8.5 4.8-8.5-4.8Z" /><path d="m3.5 12.6 8.5 4.8 8.5-4.8" /></>,
  calendar: <><rect x="3.5" y="5" width="17" height="15.5" rx="2" /><path d="M3.5 10h17M8 3v4M16 3v4" /></>,
  trash: <><path d="M4.5 7h15M10 11v6M14 11v6" /><path d="M6.5 7l.9 12.1a1 1 0 0 0 1 .9h7.2a1 1 0 0 0 1-.9L17.5 7M9 7V4.5h6V7" /></>,
  settings: <><path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="17" r="2" /></>,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2.8v2M12 19.2v2M2.8 12h2M19.2 12h2M5.5 5.5l1.4 1.4M17.1 17.1l1.4 1.4M5.5 18.5l1.4-1.4M17.1 6.9l1.4-1.4" /></>,
  moon: <path d="M19.5 14.4A7.8 7.8 0 0 1 9.6 4.5a7.8 7.8 0 1 0 9.9 9.9Z" />,
  monitor: <><rect x="3" y="4.5" width="18" height="12" rx="1.6" /><path d="M8.5 20h7M12 16.5V20" /></>,
  download: <><path d="M12 3.5v11" /><path d="m7.5 10 4.5 4.5 4.5-4.5" /><path d="M4.5 16v3a1.5 1.5 0 0 0 1.5 1.5h12a1.5 1.5 0 0 0 1.5-1.5v-3" /></>,
  logout: <><path d="M10 4.5H6a1.5 1.5 0 0 0-1.5 1.5v12A1.5 1.5 0 0 0 6 19.5h4" /><path d="M14.5 8 19 12l-4.5 4M19 12H9.5" /></>,
  card: <><rect x="2.8" y="5.5" width="18.4" height="13" rx="2" /><path d="M2.8 9.8h18.4M6.5 15h3" /></>,
  lock: <><rect x="4.8" y="10.5" width="14.4" height="10" rx="2" /><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" /></>,
  mail: <><rect x="3" y="5.5" width="18" height="13" rx="2" /><path d="m4 7 8 6 8-6" /></>,
  eye: <><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" /><circle cx="12" cy="12" r="2.8" /></>,
  list: <path d="M9 6.5h11M9 12h11M9 17.5h11M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01" />,
  star: <path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.8Z" />,
  sparkles: <><path d="M10 4.5c.6 3.4 2.1 4.9 5.5 5.5-3.4.6-4.9 2.1-5.5 5.5-.6-3.4-2.1-4.9-5.5-5.5 3.4-.6 4.9-2.1 5.5-5.5Z" /><path d="M17.5 14c.3 1.7 1 2.4 2.7 2.7-1.7.3-2.4 1-2.7 2.7-.3-1.7-1-2.4-2.7-2.7 1.7-.3 2.4-1 2.7-2.7Z" /></>,
  'share-ios': <><path d="M12 3.5v11" /><path d="m8.2 7.2 3.8-3.7 3.8 3.7" /><path d="M8.5 10.5H5.5v10h13v-10h-3" /></>,
  share: <><circle cx="17.5" cy="5.5" r="2.5" /><circle cx="6.5" cy="12" r="2.5" /><circle cx="17.5" cy="18.5" r="2.5" /><path d="m8.7 10.8 6.6-4M8.7 13.2l6.6 4" /></>,

  // ── Categories ──
  ai: <><path d="M12 3.5c.7 4 2.5 5.8 6.5 6.5-4 .7-5.8 2.5-6.5 6.5-.7-4-2.5-5.8-6.5-6.5 4-.7 5.8-2.5 6.5-6.5Z" /><path d="M18.5 16.5v4M16.5 18.5h4" /></>,
  developers: <><path d="m8.5 7-5 5 5 5" /><path d="m15.5 7 5 5-5 5" /><path d="m13.2 5-2.4 14" /></>,
  apps: <><rect x="4" y="4" width="6.5" height="6.5" rx="1.8" /><rect x="13.5" y="4" width="6.5" height="6.5" rx="3.25" /><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.8" /><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.8" /></>,
  devices: <><rect x="6.5" y="2.8" width="11" height="18.4" rx="2.4" /><path d="M10.5 18h3" /></>,
  security: <><path d="M12 3.2 5 5.8v5.8c0 4.4 2.9 7.7 7 9.2 4.1-1.5 7-4.8 7-9.2V5.8Z" /><rect x="9.3" y="11" width="5.4" height="4.4" rx="1" /><path d="M10.4 11V9.6a1.6 1.6 0 0 1 3.2 0V11" /></>,
  startups: <><path d="M14.5 4.2c2.7-.9 4.6-.8 5.3-.1.7.7.8 2.6-.1 5.3-.9 2.6-3.1 5.3-6.2 7.3l-3.5-1.3-1.3-3.5c2-3.1 4.7-5.3 7.3-6.2Z" /><circle cx="15" cy="9" r="1.6" /><path d="M8.7 12.1 5 12.3l-1.5 2.8 4 .4M11.9 15.3l-.2 3.7-2.8 1.5-.4-4" /><path d="M5.8 18.2c-.9.9-1.1 2.2-1.1 2.2s1.3-.2 2.2-1.1" /></>,
  tools: <><path d="m12 3.5 7.5 4.2v8.6L12 20.5l-7.5-4.2V7.7Z" /><path d="m4.8 7.9 7.2 4.1 7.2-4.1M12 12v8.3" /></>,
  research: <><path d="M9.5 3.5h5M10.5 3.5v5.8L5.2 18.2a1.5 1.5 0 0 0 1.3 2.3h11a1.5 1.5 0 0 0 1.3-2.3l-5.3-8.9V3.5" /><path d="M7.6 14.5h8.8" /></>,
  industry: <><path d="M3.5 20.5h17" /><rect x="5" y="9" width="5.5" height="11.5" rx=".8" /><path d="M10.5 20.5V5a1 1 0 0 1 1-1h6.5a1 1 0 0 1 1 1v15.5" /><path d="M13.5 8h3M13.5 11.5h3M13.5 15h3M7.3 12.5h1M7.3 15.8h1" /></>,
  india: <><path d="M12 21s6.5-5.4 6.5-11a6.5 6.5 0 0 0-13 0c0 5.6 6.5 11 6.5 11Z" /><circle cx="12" cy="10" r="2.4" /></>,
  markets: <><path d="M3.5 20.5h17" /><path d="M7 6.5v10M7 9h-.01" /><rect x="5.5" y="9" width="3" height="5" rx=".5" /><path d="M12 4v13" /><rect x="10.5" y="6.5" width="3" height="7" rx=".5" /><path d="M17 8v9" /><rect x="15.5" y="10" width="3" height="4.5" rx=".5" /></>,
  world: <><circle cx="12" cy="12" r="8.5" /><path d="M3.5 12h17" /><path d="M12 3.5c2.3 2.4 3.5 5.2 3.5 8.5s-1.2 6.1-3.5 8.5c-2.3-2.4-3.5-5.2-3.5-8.5s1.2-6.1 3.5-8.5Z" /></>,

  // ── Signals ──
  gift: <><rect x="3.8" y="8.5" width="16.4" height="4" rx="1" /><path d="M5.3 12.5v7a1 1 0 0 0 1 1h11.4a1 1 0 0 0 1-1v-7M12 8.5v12" /><path d="M12 8.5c-1-2.9-4.8-4.3-5.6-2.3-.6 1.6 1.9 2.3 5.6 2.3ZM12 8.5c1-2.9 4.8-4.3 5.6-2.3.6 1.6-1.9 2.3-5.6 2.3Z" /></>,
  coin: <><ellipse cx="12" cy="7" rx="7" ry="3" /><path d="M5 7v5c0 1.7 3.1 3 7 3s7-1.3 7-3V7" /><path d="M5 12v5c0 1.7 3.1 3 7 3s7-1.3 7-3v-5" /></>,
  key: <><circle cx="8" cy="15.5" r="4" /><path d="m10.9 12.6 8.6-8.6M16.5 7l2.5 2.5M14 9.5l2 2" /></>,
  flask: <><path d="M9.5 3.5h5M10.5 3.5v5.8L5.2 18.2a1.5 1.5 0 0 0 1.3 2.3h11a1.5 1.5 0 0 0 1.3-2.3l-5.3-8.9V3.5" /><circle cx="10" cy="16" r=".6" /><circle cx="13.6" cy="14.2" r=".6" /></>,
  hourglass: <><path d="M6.5 3.5h11M6.5 20.5h11" /><path d="M7.5 3.5c0 4.2 4.5 5.4 4.5 8.5s-4.5 4.3-4.5 8.5M16.5 3.5c0 4.2-4.5 5.4-4.5 8.5s4.5 4.3 4.5 8.5" /></>,
  rocket: <><path d="M14.5 4.2c2.7-.9 4.6-.8 5.3-.1.7.7.8 2.6-.1 5.3-.9 2.6-3.1 5.3-6.2 7.3l-3.5-1.3-1.3-3.5c2-3.1 4.7-5.3 7.3-6.2Z" /><circle cx="15" cy="9" r="1.6" /><path d="M8.7 12.1 5 12.3l-1.5 2.8 4 .4M11.9 15.3l-.2 3.7-2.8 1.5-.4-4" /></>,
  rollout: <><path d="M4 12h9" /><path d="m10 8 4 4-4 4" /><path d="M17 5.5v13" /><path d="M20 8v8" /></>,
  tag: <><path d="M3.5 12.4V4.5a1 1 0 0 1 1-1h7.9l8.1 8.1a1 1 0 0 1 0 1.4l-7.5 7.5a1 1 0 0 1-1.4 0Z" /><circle cx="8" cy="8" r="1.4" /></>,
  funding: <><path d="M4 18.5 9 13l3.5 3.5L20 8.5" /><path d="M15.5 8.5H20V13" /></>,
  rumour: <><path d="M4.5 12a7.5 7.5 0 1 1 3.3 6.2L4 19.5l1.2-3.5A7.4 7.4 0 0 1 4.5 12Z" /><path d="M8.6 12h.01M12 12h.01M15.4 12h.01" /></>,
  breaking: <><circle cx="12" cy="12" r="3" /><path d="M12 3.5v2M12 18.5v2M3.5 12h2M18.5 12h2" /></>,
};

export const ICON_NAMES = Object.keys(PATHS);

export default function Icon({ name, size = 18, className = '', title, strokeWidth = 1.75, filled = false, style }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 ${className}`}
      style={style}
      aria-hidden={title ? undefined : true}
      role={title ? 'img' : undefined}
      focusable="false"
    >
      {title ? <title>{title}</title> : null}
      {PATHS[name] || null}
    </svg>
  );
}

/** Category glyph on a tinted tile (the text-first stand-in for thumbnails). */
const CATEGORY_TONE = {
  ai: 'bg-violet-soft text-violet',
  developers: 'bg-blue-soft text-blue',
  apps: 'bg-green-soft text-green',
  devices: 'bg-paper-2 text-ink-2',
  security: 'bg-red-soft text-red',
  startups: 'bg-amber-soft text-amber',
  tools: 'bg-blue-soft text-blue',
  research: 'bg-violet-soft text-violet',
  industry: 'bg-paper-2 text-ink-2',
  india: 'bg-amber-soft text-amber',
  markets: 'bg-green-soft text-green',
  world: 'bg-blue-soft text-blue',
};

export function CategoryGlyph({ category, size = 34, className = '' }) {
  const tone = CATEGORY_TONE[category] || 'bg-paper-2 text-ink-2';
  const icon = PATHS[category] ? category : 'layers';
  return (
    <span aria-hidden className={`inline-flex shrink-0 items-center justify-center rounded-[9px] ${tone} ${className}`} style={{ width: size, height: size }}>
      <Icon name={icon} size={Math.round(size * 0.55)} />
    </span>
  );
}
