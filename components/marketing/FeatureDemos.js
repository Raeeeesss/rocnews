import Icon from '@/components/ui/Icon';
import { SOURCE_LOGOS } from '@/lib/source-logos';

/*
 * "Everything inside": sixteen RocNews features in four groups, each with a
 * small looping drawing. Drawings use grey bars where a screen would show
 * text, real logos only to stand for "a company" or "a source", and no
 * made-up headlines or figures; the one number shown (open programmes) comes
 * from the database.
 */

const logo = (name) => SOURCE_LOGOS[name]?.src;

function Logo({ name, size = 28 }) {
  const src = logo(name);
  if (!src) return <span className="block bg-line-2" style={{ width: size, height: size }} />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" width={size} height={size} loading="lazy" className="shrink-0 object-contain" style={{ width: size, height: size }} />;
}

const Bar = ({ ink = false, className = '', style }) => <span className={`lp-bar ${ink ? 'ink' : ''} ${className}`} style={style} />;

/* ── Never miss a thing ─────────────────────────────────────────────── */

function ActNow({ open }) {
  return (
    <div className="absolute inset-[9%] flex flex-col">
      {open > 0 && (
        <div className="flex items-end gap-2">
          <span className="font-sans text-[46px] font-extrabold leading-[0.8] tracking-[-0.05em] text-green">{open}</span>
          <span className="text-[11px] font-semibold leading-tight text-ink">
            programmes
            <br />
            open now
          </span>
        </div>
      )}
      <ul className="mt-auto space-y-2.5">
        {['Cloud credits', 'Early-access beta', 'Founder programme'].map((l, i) => (
          <li key={l}>
            <div className="flex justify-between text-[10.5px]">
              <span className="font-semibold text-ink">{l}</span>
              <span className="text-faint">Deadline</span>
            </div>
            <div className="mt-1 bg-line">
              <span className="lp-timer" style={{ '--i': i }} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Reminders() {
  return (
    <>
      <div className="absolute left-[12%] right-[12%] top-[10%] grid grid-cols-7 gap-1.5">
        {Array.from({ length: 21 }, (_, i) => (
          <span key={i} className={`aspect-square ${i === 16 ? 'lp-pulse bg-red' : i < 9 ? 'bg-line-2' : 'bg-paper'}`} />
        ))}
      </div>
      <div className="lp-card lp-wave absolute bottom-[8%] left-[8%] right-[8%] px-3 py-2" style={{ '--at': 1 }}>
        <div className="flex items-center gap-1.5 text-[10.5px]">
          <Icon name="clock" size={13} className="text-red" />
          <span className="font-bold text-ink">Closes soon</span>
          <span className="ml-auto text-faint">Reminder</span>
        </div>
        <Bar ink className="mt-2 w-[78%]" />
      </div>
    </>
  );
}

function Alerts() {
  return (
    <div className="absolute inset-[10%] flex flex-col justify-center gap-3">
      <Icon name="bell" size={22} className="icon-bell-ring mb-1 text-green" />
      {['Everything', 'Important stories', 'Only what I can act on'].map((o, i) => (
        <div key={o} className="lp-choice flex items-center gap-2.5 text-[13px] font-semibold text-muted" style={{ '--i': i }}>
          <span className="lp-box" aria-hidden />
          {o}
        </div>
      ))}
    </div>
  );
}

function Breaking() {
  return (
    <div className="absolute inset-x-[8%] top-[13%] space-y-2.5">
      {[0, 1.1, 2.2].map((at, i) => (
        <div key={at} className="lp-wave flex items-center gap-2 border-l-4 border-red bg-paper py-2.5 pl-2.5 pr-3" style={{ '--at': at }}>
          {i === 0 && (
            <>
              <span className="live-dot" aria-hidden />
              <span className="text-[10px] font-extrabold uppercase tracking-[0.08em] text-red">Breaking</span>
            </>
          )}
          <Bar ink={i === 0} className="flex-1" />
        </div>
      ))}
    </div>
  );
}

/* ── Know what is true ──────────────────────────────────────────────── */

function Verify() {
  return (
    <>
      <div className="absolute inset-x-[9%] top-[13%] bg-paper p-3">
        <Bar ink className="w-[92%]" />
        <Bar className="mt-1.5 w-[68%]" />
        <div className="lp-three mt-3 text-[11.5px] font-bold">
          <span style={{ '--i': 0 }} className="text-muted">
            Single source · 1 report
          </span>
          <span style={{ '--i': 1 }} className="flex items-center gap-1 text-green">
            <Icon name="check" size={13} strokeWidth={2.5} /> Corroborated · 3 reports
          </span>
          <span style={{ '--i': 2 }} className="flex items-center gap-1 text-green">
            <Icon name="shield" size={13} /> Official
          </span>
        </div>
      </div>
      <div className="absolute bottom-[11%] left-[9%] flex gap-1.5">
        {[0, 3, 3.4, 3.8, 6].map((at, i) => (
          <span key={i} className={`lp-wave block h-5 w-5 ${i === 4 ? 'bg-green' : 'bg-line-2'}`} style={{ '--at': at, '--dur': '9s' }} />
        ))}
      </div>
    </>
  );
}

function Sources() {
  return (
    <div className="absolute inset-x-[9%] top-[12%] bg-paper p-3">
      <Bar ink className="w-[88%]" />
      <Bar className="mt-1.5 w-[60%]" />
      <p className="mt-3 text-[10px] font-bold uppercase tracking-[0.08em] text-faint">Reported by</p>
      <ul className="mt-1.5 space-y-1.5">
        {['TechCrunch', 'The Verge', 'WIRED'].map((n, i) => (
          <li key={n} className="lp-wave flex items-center gap-2 text-[11.5px] font-semibold text-ink" style={{ '--at': 0.6 + i * 0.6 }}>
            <Logo name={n} size={18} />
            {n}
            <Icon name="external" size={12} className="ml-auto text-faint" />
          </li>
        ))}
      </ul>
    </div>
  );
}

function Corrections() {
  return (
    <div className="absolute inset-x-[9%] top-[14%] bg-paper p-3">
      <Bar ink className="w-[90%]" />
      <div className="relative mt-2">
        <Bar className="w-[80%]" />
        <span className="lp-strike absolute left-0 top-[3px] block h-[2px] w-[80%] bg-red" style={{ '--d': '0.4s' }} />
      </div>
      <Bar className="mt-2 w-[64%]" />
      <p className="lp-wave mt-3 flex items-center gap-1.5 text-[11.5px] font-bold text-blue" style={{ '--at': 2.4 }}>
        <Icon name="check" size={13} strokeWidth={2.5} /> Corrected, with a note saying what changed
      </p>
    </div>
  );
}

function NoAds() {
  return (
    <div className="absolute inset-x-[12%] top-[11%] bottom-[11%] bg-paper p-3">
      <Bar ink className="w-[70%]" />
      <Bar className="mt-1.5 w-[90%]" />
      <div className="relative mt-3 h-[44%] bg-line">
        {/* Two lines crossing out the ad space: the frame turns, the line inside draws itself. */}
        <span className="absolute left-[-6%] top-1/2 block h-[3px] w-[112%] -rotate-[24deg]">
          <span className="lp-strike block h-full w-full bg-red" style={{ '--d': '0.6s' }} />
        </span>
        <span className="absolute left-[-6%] top-1/2 block h-[3px] w-[112%] rotate-[24deg]">
          <span className="lp-strike block h-full w-full bg-red" style={{ '--d': '1s' }} />
        </span>
      </div>
      <Bar className="mt-3 w-[84%]" />
    </div>
  );
}

/* ── Make it yours ──────────────────────────────────────────────────── */

function ForYou() {
  return (
    <>
      <div className="absolute left-[9%] top-[12%] space-y-2.5">
        {['AI', 'Security', 'Startups', 'Devices'].map((t, i) => (
          <div key={t} className="flex items-center gap-2 text-[12.5px] font-semibold text-ink">
            <span className="lp-flip" style={{ '--at': i * 0.5 }}>
              <span className="block h-3.5 w-3.5 border-[1.5px] border-ink" />
              <span className="grid h-3.5 w-3.5 place-items-center bg-ink text-white">
                <Icon name="check" size={10} strokeWidth={3.5} />
              </span>
            </span>
            {t}
          </div>
        ))}
      </div>
      <div className="absolute right-[9%] top-[12%] w-[44%]">
        <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-faint">Your feed</p>
        {['100%', '78%', '92%', '58%', '84%'].map((w, i) => (
          <span key={i} className="lp-grow mt-2 block" style={{ '--at': 2 + i * 0.25 }}>
            <Bar ink={i < 2} style={{ width: w }} />
          </span>
        ))}
      </div>
    </>
  );
}

function Follow() {
  return (
    <div className="absolute inset-x-[8%] inset-y-[9%] flex flex-col justify-between">
      {['OpenAI', 'Anthropic', 'NVIDIA', 'Apple'].map((c, i) => (
        <div key={c} className="flex items-center gap-2.5">
          <Logo name={c} size={26} />
          <span className="text-[13px] font-bold text-ink">{c}</span>
          <span className="lp-flip ml-auto text-[11px] font-bold" style={{ '--at': i * 0.6 }}>
            <span className="border border-ink px-2 py-0.5 text-ink">Follow</span>
            <span className="flex items-center gap-1 px-2 py-0.5 text-green">
              <Icon name="check" size={12} strokeWidth={2.5} /> Following
            </span>
          </span>
        </div>
      ))}
    </div>
  );
}

function Saved() {
  return (
    <div className="absolute inset-x-[9%] inset-y-[11%] flex flex-col justify-between">
      {[0, 0.6, 1.2].map((at, i) => (
        <div key={at} className="flex items-center gap-2.5 bg-paper p-2">
          <span className="block h-9 w-9 shrink-0 bg-line-2" />
          <span className="flex-1">
            <Bar ink className="w-[90%]" />
            <Bar className="mt-1.5 w-[60%]" />
          </span>
          <span className="lp-flip text-ink" style={{ '--at': at }}>
            <Icon name="bookmark" size={17} />
            <Icon name="bookmark" size={17} filled className="text-green" />
          </span>
        </div>
      ))}
      <p className="lp-wave flex items-center gap-1.5 text-[11px] font-bold text-ink" style={{ '--at': 2.6 }}>
        <Icon name="layers" size={13} /> Saved to “Credits to apply for”
      </p>
    </div>
  );
}

function India() {
  return (
    <div className="absolute inset-x-[9%] top-[12%]">
      <div className="flex gap-4 border-b border-line text-[12.5px] font-bold">
        <span className="lp-flip" style={{ '--at': 0.4 }}>
          <span className="border-b-2 border-ink pb-1.5 text-ink">Global</span>
          <span className="border-b-2 border-transparent pb-1.5 text-muted">Global</span>
        </span>
        <span className="lp-flip" style={{ '--at': 0.4 }}>
          <span className="border-b-2 border-transparent pb-1.5 text-muted">India</span>
          <span className="border-b-2 border-ink pb-1.5 text-ink">India</span>
        </span>
      </div>
      <div className="lp-three mt-3">
        {[0, 1, 2].map((k) => (
          <div key={k} style={{ '--i': k }} className="space-y-2">
            {[92, 70, 84, 56].map((w, i) => (
              <Bar key={i} ink={i === 0} style={{ width: `${(w + k * 13 + i * 7) % 45 + 50}%` }} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ── Find anything ──────────────────────────────────────────────────── */

function Brief() {
  return (
    <div className="absolute inset-[9%] grid grid-cols-2 content-center gap-x-4 gap-y-2.5">
      {Array.from({ length: 10 }, (_, i) => (
        <div key={i} className="lp-wave flex items-center gap-2" style={{ '--at': i * 0.22 }}>
          <span className="mono w-4 text-[11px] font-bold text-red">{i + 1}</span>
          <Bar ink={i < 2} className="flex-1" />
        </div>
      ))}
    </div>
  );
}

function Typed({ text, icon }) {
  return (
    <div className="absolute inset-x-[8%] top-[12%] flex items-center gap-2 border border-ink bg-paper px-2.5 py-2 text-[11.5px] text-ink">
      {icon && <Icon name={icon} size={14} className="shrink-0" />}
      <span className="lp-typed min-w-0 truncate">
        <span className="lp-type" style={{ '--len': text.length }}>
          {text}
        </span>
        <span className="lp-caret" />
      </span>
    </div>
  );
}

function Ask() {
  return (
    <>
      <Typed text="Which AI credits are open?" icon="ask" />
      <div className="absolute inset-x-[8%] top-[42%] space-y-2.5">
        {[1, 2, 3].map((n, i) => (
          <div key={n} className="lp-wave flex items-center gap-2" style={{ '--at': 3.3 + i * 0.3 }}>
            <span className="mono w-3 text-[11px] font-bold text-green">{n}</span>
            <Bar ink={i === 0} className="flex-1" />
            <Icon name="external" size={12} className="text-faint" />
          </div>
        ))}
      </div>
    </>
  );
}

function Search() {
  return (
    <>
      <Typed text="WhatsApp beta" icon="search" />
      <div className="absolute inset-x-[8%] top-[40%] space-y-2">
        {[0, 1].map((i) => (
          <div key={i} className="lp-wave flex items-center gap-2.5 bg-paper p-1.5" style={{ '--at': 2.8 + i * 0.35 }}>
            <span className="block h-8 w-11 shrink-0 bg-line-2" />
            <span className="flex-1">
              <Bar ink className="w-[92%]" />
              <Bar className="mt-1.5 w-[60%]" />
            </span>
          </div>
        ))}
      </div>
    </>
  );
}

function Tools() {
  return (
    <div className="absolute inset-x-[8%] inset-y-[10%] flex flex-col justify-between">
      {['GitHub', 'Hugging Face', 'arXiv (Cornell University)', 'Product Hunt'].map((n, i) => (
        <div key={n} className="flex items-center gap-2.5">
          <Logo name={n} size={22} />
          <span className="lp-grow block flex-1" style={{ '--at': i * 0.4 }}>
            <Bar ink={i === 0} style={{ width: `${[96, 78, 64, 86][i]}%` }} />
          </span>
        </div>
      ))}
    </div>
  );
}

export const FEATURE_GROUPS = [
  {
    title: 'Never miss a thing',
    items: [
      { title: 'Act now', text: 'Free credits, betas, early access and startup programmes in one feed, each with its status and deadline.', demo: 'actnow' },
      { title: 'Deadline reminders', text: 'Track a programme and RocNews reminds you before it closes.', demo: 'reminders' },
      { title: 'Push alerts', text: 'On your phone or computer, for everything, only big stories, or only what you can act on.', demo: 'alerts' },
      { title: 'Breaking news', text: 'The biggest stories are marked Breaking at the top of the page while they are new.', demo: 'breaking' },
    ],
  },
  {
    title: 'Know what is true',
    items: [
      { title: 'How sure is it?', text: 'Every story says whether it is official, corroborated by several publishers, or a single report.', demo: 'verify' },
      { title: 'Every source listed', text: 'See who reported it, with a link to each original article.', demo: 'sources' },
      { title: 'Corrections on the page', text: 'Spot a mistake and report it. Corrections are shown on the story, never hidden.', demo: 'corrections' },
      { title: 'No ads', text: 'No ads and no sponsored ranking. Your reading data is not sold.', demo: 'noads' },
    ],
  },
  {
    title: 'Make it yours',
    items: [
      { title: 'For you', text: 'Pick your interests once; your own feed puts them first, ranked by importance.', demo: 'foryou' },
      { title: 'Follow companies', text: 'Follow OpenAI, Apple, NVIDIA or any company or topic, and its news comes to you.', demo: 'follow' },
      { title: 'Save and collect', text: 'Bookmark stories and programmes and keep them in your own collections.', demo: 'saved' },
      { title: 'India, built in', text: 'Indian startups, apps and policy next to global news, and programmes open to Indian founders.', demo: 'india' },
    ],
  },
  {
    title: 'Find anything',
    items: [
      { title: 'Daily brief', text: 'The ten things worth knowing today, in five minutes, without the repeats.', demo: 'brief' },
      { title: 'Ask RocNews', text: 'Ask a question in plain words and get the matching stories and programmes, with sources.', demo: 'ask' },
      { title: 'Search', text: 'Find any story, company, programme or tool in seconds.', demo: 'search' },
      { title: 'Tools, models & repos', text: 'New open-source models, fast-rising repositories and launches from GitHub, Hugging Face, arXiv and Product Hunt.', demo: 'tools' },
    ],
  },
];

const DEMOS = {
  actnow: ActNow,
  reminders: Reminders,
  alerts: Alerts,
  breaking: Breaking,
  verify: Verify,
  sources: Sources,
  corrections: Corrections,
  noads: NoAds,
  foryou: ForYou,
  follow: Follow,
  saved: Saved,
  india: India,
  brief: Brief,
  ask: Ask,
  search: Search,
  tools: Tools,
};

export function FeatureDemo({ demo, open }) {
  const Demo = DEMOS[demo];
  return (
    <div className="lp-stage" aria-hidden>
      <Demo open={open} />
    </div>
  );
}
