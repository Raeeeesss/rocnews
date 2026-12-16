import Link from '@/components/ui/Link';
import Icon from './Icon';
import { SETTING_ICON_PATHS } from './setting-icon-paths';

/**
 * Settings lists, set the way phone settings screens are (Apple's grouped
 * lists, Android's settings guidelines): short groups under a plain heading,
 * one row per setting with a coloured icon tile, a name, one line of help and
 * the control on the right. Square corners, like the rest of RocNews.
 */

/** Tile colours: each is dark enough for a white glyph (contrast 4.5:1 or more). */
export const TILE = {
  red: '#c0141b',
  blue: '#1b4f8c',
  green: '#12683f',
  violet: '#5b4a9e',
  amber: '#8a5300',
  ink: '#121212',
  teal: '#0f6e66',
  orange: '#b93d0b',
  pink: '#a3195b',
  sky: '#0b6aa2',
  gray: '#545454',
};

/** Icon tile for each topic. */
export const TOPIC_ICON = {
  ai: ['smart_toy', 'violet'],
  developers: ['code', 'ink'],
  apps: ['apps', 'blue'],
  devices: ['devices', 'pink'],
  security: ['security', 'teal'],
  startups: ['rocket_launch', 'orange'],
  tools: ['handyman', 'amber'],
  research: ['science', 'sky'],
  industry: ['domain', 'gray'],
  markets: ['candlestick_chart', 'green'],
};

/** A white Material Symbols glyph on a square colour tile. */
export function SettingIcon({ name, color = 'ink', size = 32 }) {
  const d = SETTING_ICON_PATHS[name];
  const glyph = Math.round(size * 0.62);
  return (
    <span aria-hidden="true" className="inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size, background: TILE[color] || color }}>
      <svg viewBox="0 -960 960 960" width={glyph} height={glyph} fill="#fff" focusable="false">
        {d && <path d={d} />}
      </svg>
    </span>
  );
}

/** A group of settings: a plain heading, one line of help, then the rows between thin rules. */
export function SettingsGroup({ id, title, description, children, className = '' }) {
  return (
    <section id={id} className={`scroll-mt-24 ${className}`} aria-labelledby={id ? `${id}-title` : undefined}>
      {(title || description) && (
        <div className="mb-2">
          {title && (
            <h2 id={id ? `${id}-title` : undefined} className="text-[13px] font-bold uppercase tracking-[0.08em] text-ink">
              {title}
            </h2>
          )}
          {description && <p className="mt-1 text-[13.5px] leading-snug text-muted">{description}</p>}
        </div>
      )}
      <ul className="divide-y divide-line border-y border-line">{children}</ul>
    </section>
  );
}

const ROW = 'flex min-h-[62px] w-full items-center gap-3.5 py-3 text-left';

function Body({ icon, color, title, help, danger }) {
  return (
    <>
      {icon && <SettingIcon name={icon} color={color} />}
      <span className="min-w-0 flex-1">
        <span className={`block text-[15.5px] font-semibold leading-snug ${danger ? 'text-red' : 'text-ink'}`}>{title}</span>
        {help && <span className="mt-0.5 block text-[13px] font-normal leading-snug text-muted">{help}</span>}
      </span>
    </>
  );
}

/** A row that opens another page; `value` is a short status shown before the arrow. */
export function SettingsLink({ href, value, ...body }) {
  return (
    <li>
      <Link href={href} className={`${ROW} -mx-2 px-2 hover:bg-paper-2`}>
        <Body {...body} />
        {value && <span className="max-w-[40%] truncate text-right text-[13.5px] text-muted">{value}</span>}
        <Icon name="chevron" size={18} className="shrink-0 text-faint" />
      </Link>
    </li>
  );
}

/** An on/off setting: the whole row toggles a square switch. */
export function SettingsSwitch({ name, value = 'on', defaultChecked, ...body }) {
  return (
    <li>
      <label className={`${ROW} cursor-pointer`}>
        <Body {...body} />
        <input type="checkbox" role="switch" name={name} value={value} defaultChecked={defaultChecked} className="switch" />
      </label>
    </li>
  );
}

/** One of several choices: a tick marks the chosen row. */
export function SettingsChoice({ name, value, defaultChecked, badge, ...body }) {
  return (
    <li>
      <label className={`${ROW} -mx-2 cursor-pointer px-2 has-checked:bg-green-soft has-focus-visible:outline-2 has-focus-visible:outline-ink`}>
        <Body {...body} title={badge ? <>{body.title} <span className="ml-1 text-[11px] font-bold uppercase tracking-wider text-green">{badge}</span></> : body.title} />
        <input type="radio" name={name} value={value} defaultChecked={defaultChecked} className="peer sr-only" />
        <Icon name="check" size={22} strokeWidth={2.5} className="invisible shrink-0 text-green peer-checked:visible" />
      </label>
    </li>
  );
}

/** A row with its own control on the right (a button, a status); `note` shows under it, full width. */
export function SettingsItem({ children, note, ...body }) {
  return (
    <li className={`${ROW} flex-wrap`}>
      <Body {...body} />
      {children && <div className="shrink-0">{children}</div>}
      {note && <div className="basis-full sm:pl-11.5">{note}</div>}
    </li>
  );
}

/** A row that opens in place to show more settings under it. */
export function SettingsDetails({ children, open = false, ...body }) {
  return (
    <li>
      <details className="group" open={open}>
        <summary className={`${ROW} -mx-2 cursor-pointer list-none px-2 hover:bg-paper-2 [&::-webkit-details-marker]:hidden`}>
          <Body {...body} />
          <Icon name="chevron-down" size={18} className="shrink-0 text-faint transition-transform group-open:rotate-180" />
        </summary>
        <div className="pb-5 pt-1 sm:pl-11.5">{children}</div>
      </details>
    </li>
  );
}
