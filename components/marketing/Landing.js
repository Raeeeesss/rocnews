import Link from '@/components/ui/Link';
import { formatDate, newsAgo } from '@/lib/format';
import LiveUpdates from '@/components/news/LiveUpdates';
import AppSignIn from '@/components/pwa/AppSignIn';
import { CATEGORY_SECTIONS } from '@/lib/sections';
import { TOPIC_PHOTOS } from '@/lib/topic-photos';
import { SOURCE_LOGOS } from '@/lib/source-logos';
import { SCREENS, SCREENS_CAPTURED } from '@/lib/product-screens';
import Icon from '@/components/ui/Icon';
import { DeadlineText } from '@/components/opportunities/OpportunityCard';
import PricingCard from '@/components/billing/PricingCard';
import { faqItems } from './Faq';
import CoverageIndex from './CoverageIndex';
import FrontHero from '@/components/news/FrontHero';
import ProductTour from './ProductTour';
import PauseOffscreen from './PauseOffscreen';
import { FEATURE_GROUPS, FeatureDemo } from './FeatureDemos';
import { TRIAL_DAYS } from '@/lib/billing/trial';
import './landing.css';

/*
 * The front door for visitors who are not signed in. Reading news needs an
 * account, so this page links to no story: it explains what RocNews does with
 * real counts from the database, the publishers' own logos, pictures of real
 * RocNews screens (dated) and small drawings (grey bars where a screen would
 * show text). Layout and motion come from the references in
 * docs/research/06-landing-references.md: a giant split headline with a
 * picture window, product screens in frames, moving source logos, step
 * diagrams, a screen tour, sixteen feature drawings and a numbered section index.
 */

const photo = (key, n) => TOPIC_PHOTOS[key]?.[n] || TOPIC_PHOTOS[key]?.[0] || TOPIC_PHOTOS.industry[0];

// One photo per section in the index.
const COVER = { ai: 2, developers: 1, apps: 2, devices: 0, security: 0, startups: 1, tools: 0, research: 1, industry: 3 };

// Real screens shown in the tour, in this order.
const TOUR = [
  ['front', 'Front page', 'The top tech stories, ranked by importance, with a picture on every story and Breaking at the top.'],
  ['story', 'Story page', 'What happened, who reported it, and how sure it is, with every source linked.'],
  ['act-now', 'Act now', 'Programmes, credits and betas with their status and deadline, checked against the official pages.'],
  ['brief', 'Daily brief', 'What matters today, put together from verified stories, without the repeats.'],
  ['company', 'Companies', 'A page for every company and topic. Follow it and its news comes to you.'],
  ['tools', 'Tools, models & repos', 'New open-source models, repositories and launches, with their licence and source.'],
  ['search', 'Search', 'Any story, company, programme or tool, found in seconds.'],
];

const capturedOn = (d) => formatDate(`${d}T12:00:00Z`);

// Official newsrooms named in the "checked" diagram, when they are active sources.
const CHECK_FIRST = ['OpenAI', 'Anthropic', 'Google', 'Apple', 'GitHub', 'Microsoft', 'Meta'];

const shortName = (p) => p.replace(/\s*\(.*\)\s*$/, '');

// What every story page holds, shown in the A-to-Z band.
const AZ = [
  ['clock', 'The story in 30 seconds'],
  ['rocket', 'How to get it'],
  ['coin', 'Price and availability'],
  ['calendar', 'Timeline'],
  ['video', 'Official videos'],
  ['ask', 'Questions answered'],
  ['check', 'How sure it is'],
  ['external', 'Every source linked'],
];

export default function Landing({ stats, publishers = [], openProgrammes = 0, plans, upiPlans = [], paywall, front = {}, offers = [], moved = false }) {
  const join = '/signup';
  // The live bar offers "N new stories" for anything RocNews adds after this moment.
  const renderedAt = new Date().toISOString();
  const joinLabel = paywall ? `Try ${TRIAL_DAYS} days free` : 'Create your account';

  const named = (p) => ({ name: shortName(p.publisher), logo: SOURCE_LOGOS[p.publisher]?.src });
  const official = publishers.filter((p) => p.tier === 1).map(named);
  const press = publishers.filter((p) => p.tier !== 1).map(named);
  const tour = TOUR.filter(([key]) => SCREENS[key]).map(([key, title, text]) => ({ key, title, text, shot: SCREENS[key] }));
  const officialNames = official.map((o) => o.name);
  const checked = [...CHECK_FIRST.filter((n) => officialNames.includes(n)), ...officialNames.filter((n) => !CHECK_FIRST.includes(n))].slice(0, 5);

  const figures = [
    { n: stats.stories, label: 'stories in the last 24 hours' },
    { n: stats.sources, label: 'newsrooms and publications checked' },
    openProgrammes > 0 ? { n: openProgrammes, label: 'programmes open to apply for now' } : { n: stats.verified, label: 'confirmed by an official or second source' },
  ].filter((f) => f.n > 0);

  // Payment questions only matter when reading is paid.
  const faq = paywall ? faqItems() : faqItems().filter(([q]) => q.startsWith('Is it only') || q.startsWith('How fast'));

  const coverage = Object.entries(CATEGORY_SECTIONS).map(([key, s]) => ({
    key,
    href: `/${key}`,
    title: s.title,
    description: s.description,
    photo: photo(key, COVER[key] ?? 0),
  }));

  return (
    <div className="lp">
      <PauseOffscreen />
      <AppSignIn />
      {/* ── Front page: today's real top stories, set like The Hindu and The Indian Express ── */}
      <section className="container-page pt-4 sm:pt-5" aria-labelledby="lp-title">
        <LiveUpdates key={renderedAt} since={renderedAt} />
        <Offer join={join} joinLabel={joinLabel} paywall={paywall} offers={offers} more={openProgrammes - offers.length} moved={moved} />
        <div className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-line pb-3 text-[12.5px]">
          <span className="inline-flex items-center gap-2 font-bold uppercase tracking-[0.1em] text-red">
            <span className="live-dot" aria-hidden /> Live
          </span>
          {stats.latest && <span className="text-ink-2">Updated {newsAgo(stats.latest).toLowerCase()}</span>}
          <span className="font-semibold text-ink lg:hidden">{formatDate(new Date(), { extra: { weekday: 'long' } })}</span>
          <span className="ml-auto text-muted">
            {stats.stories} stories in 24 hours from {stats.sources} sources
          </span>
        </div>
        {front.lead && (
          <FrontHero
            lead={front.lead}
            left={front.left}
            under={front.under}
            latest={front.latest}
            showSave={false}
            aside={
              <div className="mt-6 bg-ink p-5 text-white">
                <p className="font-display text-[22px] font-black leading-tight">Read every story from A to Z.</p>
                <p className="mt-2 text-[13.5px] leading-relaxed text-white/80">
                  Key points, how to get it, price, timeline, videos and answers, on one page. {paywall ? `${TRIAL_DAYS} days free, no card needed.` : 'No ads.'}
                </p>
                <Link href={join} className="btn mt-4 h-11 w-full bg-red text-[14px] font-bold text-white hover:bg-[#9e1016]">
                  {joinLabel}
                </Link>
                <Link href="/signin" className="mt-2 block text-center text-[13px] font-semibold text-white/80 underline underline-offset-2 hover:text-white">
                  I have an account: sign in
                </Link>
              </div>
            }
          />
        )}
      </section>

      {/* ── What a story page holds: the A-to-Z band ───────────────────── */}
      <section className="mt-12 bg-ink text-white sm:mt-16" aria-labelledby="lp-az">
        <div className="container-page grid items-center gap-x-12 gap-y-8 py-12 sm:py-16 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <p className="text-[12px] font-bold uppercase tracking-[0.12em] text-red-soft">Everything on one page</p>
            <h2 id="lp-az" className="mt-3 font-display text-[40px] font-black leading-[1.02] tracking-[-0.02em] sm:text-[60px]">
              The whole story, <em className="text-[#ff5a5f]">A to Z.</em>
            </h2>
            <p className="mt-4 max-w-[52ch] font-serif text-[17px] leading-relaxed text-white/85">
              Not a headline and a link. Every important story opens with what happened, what it is, how to get it, the price, where it works, the timeline, the
              official video and the questions people ask, written from all the reports, with every source linked.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link href={join} className="btn group h-[52px] bg-red !px-7 text-[15px] font-bold text-white hover:bg-[#9e1016]">
                {joinLabel}
                <Icon name="arrow-right" size={18} className="transition-transform duration-300 group-hover:translate-x-1" />
              </Link>
              <Link href="/signin" className="btn h-[52px] border border-white/60 !px-7 text-[15px] font-semibold text-white hover:bg-white/10">
                Sign in
              </Link>
            </div>
          </div>
          <ul className="grid grid-cols-2 gap-px bg-white/15 lg:col-span-5">
            {AZ.map(([icon, label]) => (
              <li key={label} className="flex items-center gap-3 bg-ink p-4">
                <span className="grid h-9 w-9 shrink-0 place-items-center bg-red" aria-hidden>
                  <Icon name={icon} size={18} />
                </span>
                <span className="text-[14px] font-semibold leading-snug">{label}</span>
              </li>
            ))}
          </ul>
        </div>
        {figures.length > 0 && (
          <dl className="container-page grid grid-cols-3 border-t border-white/15 py-8">
            {figures.map((f, i) => (
              <div key={f.label} className="flex flex-col border-l border-white/20 pl-3 sm:pl-5">
                <dt className="order-2 mt-2 max-w-[18ch] text-[12px] leading-snug text-white/70 sm:text-[13px]">{f.label}</dt>
                <dd className="order-1 font-display text-[34px] font-black leading-none sm:text-[58px]">
                  <span className="lp-count" style={{ '--to': f.n, '--d': `${300 + i * 150}ms` }} aria-hidden />
                  <span className="sr-only">{f.n}</span>
                </dd>
              </div>
            ))}
          </dl>
        )}
      </section>

      {/* ── Sources, moving ────────────────────────────────────────────── */}
      {official.length > 0 && (
        <section aria-labelledby="lp-sources" className="border-y border-ink py-10 sm:py-14">
          <div className="container-page mb-8 grid items-end gap-x-10 gap-y-3 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <p className="text-[12px] font-bold uppercase tracking-[0.1em] text-red">Checked every few minutes</p>
              <h2 id="lp-sources" className="mt-3 font-display text-[36px] font-black leading-[1] tracking-[-0.02em] text-ink sm:text-[54px]">
                {stats.sources || publishers.length} sources, straight from the newsroom.
              </h2>
            </div>
            <p className="text-[14.5px] leading-relaxed text-muted lg:col-span-4">
              The companies’ own announcements first, then the publications that cover them.{' '}
              <Link href="/sources" className="font-semibold text-ink underline decoration-line-2 underline-offset-4 hover:decoration-ink">
                See every source
              </Link>
            </p>
          </div>
          <p className="container-page mb-3 text-[11px] font-bold uppercase tracking-[0.12em] text-faint">Official newsrooms</p>
          <LogoRow items={official} t="70s" />
          {press.length > 0 && (
            <>
              <p className="container-page mb-3 mt-8 text-[11px] font-bold uppercase tracking-[0.12em] text-faint">Publications</p>
              <LogoRow items={press} t="120s" reverse />
            </>
          )}
          <p className="container-page mt-8 text-[11.5px] leading-relaxed text-faint">
            Logos belong to their owners and are shown only to identify the sources RocNews checks. RocNews is independent: these organisations
            do not endorse it.
          </p>
        </section>
      )}

      {/* ── How it works ───────────────────────────────────────────────── */}
      <section className="container-page mt-20 sm:mt-28" aria-labelledby="lp-how">
        <SectionTitle id="lp-how" kicker="How RocNews works" aside="The same four steps run every few minutes, all day and night.">
          From the newsroom to your phone in minutes.
        </SectionTitle>
        <ol className="mt-10 grid gap-x-6 gap-y-12 sm:mt-14 sm:grid-cols-2 lg:grid-cols-4">
          <Step n={1} title="Checked" visual={<CheckDiagram names={checked} />}>
            We read {stats.sources ? `${stats.sources} ` : ''}official newsrooms, publications and developer changelogs, so you don’t have to.
          </Step>
          <Step n={2} title="Merged" visual={<MergeDiagram />}>
            When many sites report the same news you get one story, with every source listed under it.
          </Step>
          <Step n={3} title="Ranked" visual={<RankDiagram />}>
            By importance, not clicks: official confirmation and independent reports push a story up.
          </Step>
          <Step n={4} title="Alerted" visual={<AlertDiagram />}>
            A push alert reaches your phone or computer as soon as a story you care about is confirmed.
          </Step>
        </ol>
      </section>

      {/* ── Screen tour ────────────────────────────────────────────────── */}
      {tour.length > 0 && (
        <section className="container-page mt-20 sm:mt-28" aria-labelledby="lp-tour">
          <SectionTitle id="lp-tour" kicker="Take the tour" aside="Pick a screen, or let the tour play.">
            Inside RocNews.
          </SectionTitle>
          <div className="mt-10 sm:mt-14">
            <ProductTour items={tour} captured={capturedOn(SCREENS_CAPTURED)} />
          </div>
        </section>
      )}

      {/* ── Everything inside ──────────────────────────────────────────── */}
      <section className="container-page mt-20 sm:mt-28" aria-labelledby="lp-get">
        <SectionTitle id="lp-get" kicker="What you get" aside={paywall ? `All of it in one plan: ${TRIAL_DAYS} days free with no card, then $10 a year or $1 a month. No ads.` : 'All of it with one account. No ads.'}>
          Sixteen ways RocNews keeps you ahead.
        </SectionTitle>
        {FEATURE_GROUPS.map((g, gi) => (
          <div key={g.title} className="mt-12 sm:mt-16">
            <h3 className="flex items-baseline gap-3 border-t-[3px] border-ink pt-3">
              <span className="mono text-[13px] font-bold text-red">{String(gi + 1).padStart(2, '0')}</span>
              <span className="font-sans text-[22px] font-extrabold tracking-[-0.03em] text-ink sm:text-[26px]">{g.title}</span>
            </h3>
            <ul className="mt-6 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
              {g.items.map((f) => (
                <li key={f.title} className="lp-reveal lp-feature">
                  <FeatureDemo demo={f.demo} open={openProgrammes} />
                  <h4 className="mt-4 font-sans text-[18px] font-extrabold tracking-[-0.02em] text-ink">{f.title}</h4>
                  <p className="mt-1 text-[14px] leading-relaxed text-muted">{f.text}</p>
                </li>
              ))}
            </ul>
          </div>
        ))}
        <div className="mt-12 flex flex-wrap items-center gap-3">
          <Link href={join} className="btn-primary h-[52px] !px-7 text-[15px]">
            {joinLabel}
          </Link>
          <span className="text-[13.5px] text-muted">Works as an app on your phone and computer: add it to your home screen from the browser.</span>
        </div>
      </section>

      {/* ── What we cover ──────────────────────────────────────────────── */}
      <section className="container-page mt-20 sm:mt-28" aria-labelledby="lp-cover">
        <SectionTitle id="lp-cover" kicker="What we cover" aside="Tech only: no politics, sport or celebrity news.">
          {coverage.length} sections. All tech.
        </SectionTitle>
        <div className="mt-10 sm:mt-14">
          <CoverageIndex items={coverage} />
        </div>
        <p className="mt-5 text-[12px] text-muted">
          Section photos are freely licensed pictures from Wikimedia Commons:{' '}
          <Link href="/about/image-credits" className="underline">
            photographers and licences
          </Link>
          .
        </p>
      </section>

      {/* ── Questions ──────────────────────────────────────────────────── */}
      <section id="pricing" className="container-page mt-20 grid items-start gap-x-12 gap-y-8 sm:mt-28 lg:grid-cols-12" aria-labelledby="lp-faq">
        <div className="lp-reveal lg:col-span-5">
          <p className="text-[12px] font-bold uppercase tracking-[0.1em] text-green">Questions</p>
          <h2 id="lp-faq" className="mt-3 font-sans text-[36px] font-extrabold leading-[0.98] tracking-[-0.045em] text-ink sm:text-[58px]">
            Good to know.
          </h2>
          <p className="mt-4 text-[14.5px] leading-relaxed text-muted">
            The full rules are in our <Link href="/methodology" className="link">methodology</Link>, <Link href="/terms" className="link">terms</Link>{' '}
            and <Link href="/privacy" className="link">privacy policy</Link>.
          </p>
          {paywall && (
            <div className="mt-8">
              <PricingCard plans={plans} upiPlans={upiPlans} signedIn={false} />
            </div>
          )}
        </div>
        <dl className="border-t border-ink lg:col-span-7">
          {faq.map(([q, a]) => (
            <div key={q} className="lp-reveal grid gap-x-8 gap-y-1 border-b border-line py-5 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
              <dt className="headline text-[19px] leading-snug">{q}</dt>
              <dd className="text-[14.5px] leading-relaxed text-muted">{a}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* ── Last call ──────────────────────────────────────────────────── */}
      <section className="mt-20 border-t border-ink sm:mt-28" aria-labelledby="lp-last">
        <div className="container-page pb-4 pt-12 sm:pt-16">
          <h2 id="lp-last" className="lp-display lp-last">
            <span className="lp-line lp-slide-l">Don’t miss</span>
            <span className="lp-line lp-slide-r text-right">
              <span className="lp-serif">the next</span> one.
            </span>
          </h2>
          <div className="mt-10 flex flex-col items-start justify-between gap-6 border-t border-line pt-6 sm:flex-row sm:items-center">
            <p className="max-w-[46ch] text-[15px] leading-relaxed text-ink-2">
              Join RocNews and get the tech news that matters, checked and ranked, the moment it happens.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link href={join} className="btn-primary h-[52px] !px-7 text-[15px]">
                {joinLabel}
              </Link>
              <Link href="/signin" className="btn-secondary h-[52px] !px-7 text-[15px]">
                Sign in
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

/** What RocNews is for, first thing on every screen: the offer, one button, and real programmes open today. */
function Offer({ join, joinLabel, paywall, offers, more, moved }) {
  return (
    <>
    {moved && (
      <p className="mb-5 border-l-[3px] border-ink bg-paper-2 px-4 py-3 text-[14.5px] text-ink-2">
        Your account is now in use on another device. <Link href="/signin" className="link font-semibold">Sign in</Link> to read here instead.
      </p>
    )}
    <div className="mb-6 grid gap-x-12 gap-y-6 border-b-[3px] border-ink pb-6 lg:grid-cols-12 lg:items-center">
      <div className={offers.length ? 'lg:col-span-6' : 'lg:col-span-9'}>
        <h1 id="lp-title" className="font-display text-[32px] font-black leading-[1.05] tracking-[-0.02em] text-ink sm:text-[46px]">
          Free credits, betas and startup programmes. Before they close.
        </h1>
        <p className="mt-3 max-w-[52ch] text-[15.5px] leading-relaxed text-ink-2">
          RocNews finds the offers founders and developers hear about too late, reminds you of the deadline, and brings you the tech news that matters.
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
          <Link href={join} className="btn h-12 bg-red !px-6 text-[15px] font-bold text-white hover:bg-[#9e1016]">
            {joinLabel}
          </Link>
          {paywall && <span className="text-[14px] font-semibold text-ink-2">No card needed</span>}
        </div>
      </div>
      {offers.length > 0 && (
        <div className="lg:col-span-6">
          <h2 className="border-t border-line pt-3 text-[14px] font-bold text-green lg:border-t-0 lg:pt-0">Open to apply today</h2>
          <ul>
            {offers.map((o) => (
              <li key={o.id} className="border-b border-line py-2.5 last:border-0">
                <Link href={`/opportunities/${o.slug}`} className="group block">
                  <span className="headline block text-[17px] leading-snug group-hover:underline">{o.name}</span>
                  {o.benefit_value_text && <span className="mt-0.5 line-clamp-1 text-[14px] font-semibold text-ink-2">{o.benefit_value_text}</span>}
                  <span className="mt-0.5 block text-[13px] text-muted">
                    {o.next_deadline_at ? <DeadlineText at={o.next_deadline_at} label={o.next_deadline_label} compact /> : o.is_rolling ? 'Rolling applications' : o.organisation}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          {more > 0 && (
            <Link href="/opportunities" className="link text-[14px] font-semibold">
              See {more} more
            </Link>
          )}
        </div>
      )}
    </div>
    </>
  );
}

function SectionTitle({ id, kicker, aside, children }) {
  return (
    <div className="lp-reveal grid items-end gap-x-10 gap-y-4 lg:grid-cols-12">
      <div className="lg:col-span-8">
        <p className="text-[12px] font-bold uppercase tracking-[0.1em] text-red">{kicker}</p>
        <h2 id={id} className="mt-3 font-display text-[38px] font-black leading-[1] tracking-[-0.02em] text-ink sm:text-[58px]">
          {children}
        </h2>
      </div>
      {aside && <p className="text-[15px] leading-relaxed text-muted lg:col-span-4 lg:pb-1.5">{aside}</p>}
    </div>
  );
}

/** A moving row of logos with the name under each; a second copy makes the loop seamless. */
function LogoRow({ items, reverse = false, t }) {
  const shown = items.filter((i) => i.logo);
  const list = (copy) => (
    <ul className="flex shrink-0 items-start" aria-hidden={copy || undefined}>
      {shown.map((it) => (
        <li key={it.name} className="flex w-[124px] shrink-0 flex-col items-center gap-2.5 px-2 sm:w-[140px]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={it.logo} alt="" width={56} height={56} loading="lazy" decoding="async" className="h-12 w-12 object-contain sm:h-14 sm:w-14" />
          <span className="text-center text-[12.5px] font-semibold leading-tight text-ink">{it.name}</span>
        </li>
      ))}
    </ul>
  );
  return (
    <div className="lp-marquee">
      <div className="lp-track" data-reverse={reverse ? '' : undefined} style={{ '--t': t }}>
        {list(false)}
        {list(true)}
      </div>
    </div>
  );
}

function Step({ n, title, visual, children }) {
  return (
    <li className="lp-reveal">
      <div className="lp-stage" aria-hidden>
        {visual}
      </div>
      <div className="mt-4 flex items-baseline gap-3 border-t border-ink pt-3">
        <span className="mono text-[13px] font-bold text-red">{String(n).padStart(2, '0')}</span>
        <h3 className="font-sans text-[22px] font-extrabold tracking-[-0.03em] text-ink">{title}</h3>
      </div>
      <p className="mt-1.5 text-[14.5px] leading-relaxed text-muted">{children}</p>
    </li>
  );
}

function CheckDiagram({ names }) {
  const rows = names.length ? names : ['', '', '', '', ''];
  return (
    <div className="absolute inset-[8%] flex flex-col">
      {rows.map((name, i) => (
        <div key={name || i} className="lp-check-row">
          <span className="lp-tick" style={{ '--i': i }}>
            <Icon name="check" size={13} strokeWidth={3} />
          </span>
          {name ? <span className="truncate text-[13px] font-semibold text-ink">{name}</span> : <span className="lp-bar w-[40%]" />}
          <span className="lp-bar ml-auto w-[28%]" />
        </div>
      ))}
    </div>
  );
}

function MergeDiagram() {
  const cards = [
    { y0: -78, r: '-3deg' },
    { y0: 0, r: '0deg' },
    { y0: 78, r: '2.5deg' },
  ];
  return (
    <>
      {cards.map((c, i) => (
        <div key={i} className="lp-merge-card" style={{ '--y0': c.y0, '--r': c.r, zIndex: 3 - i }}>
          <span className="lp-bar ink w-[86%]" />
          <span className="lp-bar mt-2 w-[58%]" />
          <span className="lp-bar mt-2 w-[70%]" />
        </div>
      ))}
      <div className="lp-merge-count absolute bottom-[8%] left-[12%] text-[12px] font-bold text-green">3 sources · 1 story</div>
    </>
  );
}

function RankDiagram() {
  // Rows start in arrival order and settle by importance.
  const rows = [
    { w: '40%', from: 0, to: 2, cls: '' },
    { w: '92%', from: 1, to: 0, cls: 'ink' },
    { w: '66%', from: 2, to: 1, cls: '' },
    { w: '24%', from: 3, to: 3, cls: '' },
  ];
  return (
    <>
      <div className="absolute bottom-[14%] left-[8%] top-[14%] grid grid-rows-4 items-center text-[12px] font-bold text-faint">
        {[1, 2, 3, 4].map((n) => (
          <span key={n}>{n}</span>
        ))}
      </div>
      {rows.map((r, i) => (
        <div key={i} className="lp-rank-row" style={{ top: '14%', height: '18%', left: '20%', right: '8%', '--from-row': r.from, '--to-row': r.to }}>
          <span className={`lp-bar ${r.cls}`} style={{ width: r.w, height: 9 }} />
        </div>
      ))}
    </>
  );
}

function AlertDiagram() {
  return (
    <>
      <div className="absolute inset-x-[24%] bottom-[-12%] top-[7%] border-2 border-ink bg-paper">
        <div className="pt-[16%] text-center font-sans text-[26px] font-light tracking-[-0.02em] text-ink">09:41</div>
      </div>
      <div className="lp-note">
        <div className="flex items-center gap-1.5 text-[11px]">
          <Icon name="bell" size={14} className="text-green" />
          <span className="font-bold text-ink">RocNews</span>
          <span className="ml-auto text-faint">now</span>
        </div>
        <span className="lp-bar ink mt-2.5 w-[92%]" />
        <span className="lp-bar mt-1.5 w-[64%]" />
      </div>
    </>
  );
}
