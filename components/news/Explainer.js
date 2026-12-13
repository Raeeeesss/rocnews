import Icon from '@/components/ui/Icon';

/*
 * RocNews's write-up on a story page: the story in 30 seconds, then the full
 * story in RocNews's own words, then key figures, what it is, how to get it,
 * availability, timeline, questions and what is still unknown. Older
 * write-ups without the full story show their separate sections instead
 * (what happened, why it matters, who is affected, background, what's next).
 * Written by the AI from the matched reports (lib/ai/enrich.js) and labelled
 * as such.
 */

const NOT_STATED = /^not stated/i;

const KIND = {
  product: ['rocket', 'Product'],
  feature: ['sparkles', 'New feature'],
  ai_model: ['ai', 'AI model'],
  company: ['industry', 'Company'],
  funding: ['funding', 'Funding'],
  acquisition: ['coin', 'Acquisition'],
  programme: ['gift', 'Programme'],
  vulnerability: ['security', 'Security flaw'],
  outage: ['alert', 'Outage'],
  policy: ['shield', 'Policy'],
  research: ['research', 'Research'],
  event: ['calendar', 'Event'],
  other: ['info', 'In focus'],
};

const AVAILABILITY = [
  ['who', 'user', 'Who can get it'],
  ['where', 'compass', 'Where'],
  ['price', 'coin', 'Price'],
  ['platforms', 'monitor', 'Platforms'],
  ['when', 'calendar', 'When'],
];

function H2({ icon, children }) {
  return (
    <h2 className="mb-3 mt-10 flex items-center gap-2.5 border-t border-line pt-5 font-display text-[23px] font-black leading-tight text-ink sm:text-[26px]">
      {icon && (
        <span className="grid h-8 w-8 shrink-0 place-items-center bg-red text-white" aria-hidden>
          <Icon name={icon} size={17} strokeWidth={2} />
        </span>
      )}
      {children}
    </h2>
  );
}

function P({ children }) {
  if (!children) return null;
  return <p className="font-serif text-[17.5px] leading-[1.75] text-ink-2">{children}</p>;
}

export default function Explainer({ x, model }) {
  const kind = x.what_is_it ? KIND[x.what_is_it.kind] || KIND.other : null;
  const avail = x.availability ? AVAILABILITY.filter(([k]) => x.availability[k] && !NOT_STATED.test(x.availability[k])) : [];
  const full = x.story?.length > 0;
  return (
    <div className="max-w-[760px]">
      {x.key_points?.length > 0 && (
        <section aria-labelledby="ex-30s" className="border-l-4 border-red bg-paper-2 px-5 py-4 sm:px-6 sm:py-5">
          <h2 id="ex-30s" className="flex items-center gap-2 text-[12.5px] font-bold uppercase tracking-[0.08em] text-red">
            <Icon name="clock" size={15} /> The story in 30 seconds
          </h2>
          <ul className="mt-3 space-y-2.5">
            {x.key_points.map((k) => (
              <li key={k} className="flex gap-2.5 font-serif text-[16.5px] leading-[1.55] text-ink">
                <Icon name="check" size={17} strokeWidth={2.5} className="mt-1 shrink-0 text-green" />
                <span>{k}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {full && (
        <div className="mt-8 space-y-5">
          {x.story.map((p, i) => (
            <p key={i} className="font-serif text-[18px] leading-[1.8] text-ink sm:text-[19px]">
              {p}
            </p>
          ))}
        </div>
      )}

      {x.numbers?.length > 0 && (
        <section aria-label="Key figures" className="mt-6 grid grid-cols-2 gap-px border border-line bg-line sm:flex">
          {x.numbers.slice(0, 4).map((n) => (
            <div key={`${n.value}-${n.label}`} className="bg-paper px-4 py-4 odd:last:col-span-2 sm:flex-1">
              <div className="font-display text-[30px] font-black leading-none tracking-[-0.02em] text-red">{n.value}</div>
              <div className="mt-1.5 text-[12.5px] leading-snug text-muted">{n.label}</div>
            </div>
          ))}
        </section>
      )}

      {!full && (
        <>
          <H2 icon="list">What happened</H2>
          <P>{x.what_happened}</P>
        </>
      )}

      {x.what_is_it && (
        <section className="mt-8 flex gap-4 border border-ink p-4 sm:p-5">
          <span className="grid h-12 w-12 shrink-0 place-items-center bg-ink text-white" aria-hidden>
            <Icon name={kind[0]} size={24} />
          </span>
          <div className="min-w-0">
            <p className="text-[11.5px] font-bold uppercase tracking-[0.08em] text-red">{kind[1]}</p>
            <h2 className="mt-0.5 font-serif text-[20px] font-bold text-ink">{x.what_is_it.name}</h2>
            <p className="mt-1.5 text-[15.5px] leading-relaxed text-ink-2">{x.what_is_it.description}</p>
          </div>
        </section>
      )}

      {x.how_to_use?.length > 0 && (
        <>
          <H2 icon="rocket">How to get it</H2>
          <ol className="space-y-3">
            {x.how_to_use.map((step, i) => (
              <li key={step} className="flex gap-4">
                <span className="font-display text-[28px] font-black leading-none text-red" aria-hidden>
                  {i + 1}
                </span>
                <span className="pt-1 font-serif text-[16.5px] leading-[1.6] text-ink-2">{step}</span>
              </li>
            ))}
          </ol>
        </>
      )}

      {avail.length > 0 && (
        <section aria-label="Availability" className="mt-8 border-t-[3px] border-ink">
          <dl className="divide-y divide-line">
            {avail.map(([k, icon, label]) => (
              <div key={k} className="grid grid-cols-[150px_1fr] gap-3 py-3 sm:grid-cols-[190px_1fr]">
                <dt className="flex items-center gap-2 text-[13px] font-bold uppercase tracking-[0.05em] text-ink">
                  <Icon name={icon} size={16} className="text-red" /> {label}
                </dt>
                <dd className="text-[15.5px] leading-relaxed text-ink-2">{x.availability[k]}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {!full && (
        <>
          <H2 icon="star">Why it matters</H2>
          <P>{x.why_it_matters}</P>
        </>
      )}

      {!full && x.who_affected && !/^not clear/i.test(x.who_affected) && (
        <>
          <H2 icon="user">Who is affected</H2>
          <P>{x.who_affected}</P>
        </>
      )}

      {!full && x.background && (
        <>
          <H2 icon="layers">Background</H2>
          <P>{x.background}</P>
        </>
      )}

      {x.timeline?.length > 0 && (
        <>
          <H2 icon="calendar">Timeline</H2>
          <ol className="relative ml-1.5 border-l-2 border-line">
            {x.timeline.map((t) => (
              <li key={`${t.date}-${t.event}`} className="relative pb-5 pl-6 last:pb-0">
                <span className="absolute -left-[7px] top-1.5 block h-3 w-3 bg-red" aria-hidden />
                <p className="text-[12.5px] font-bold uppercase tracking-[0.05em] text-red">{t.date}</p>
                <p className="mt-0.5 font-serif text-[16px] leading-[1.55] text-ink-2">{t.event}</p>
              </li>
            ))}
          </ol>
        </>
      )}

      {!full && (
        <>
          <H2 icon="chevron">What happens next</H2>
          <P>{x.whats_next}</P>
        </>
      )}

      {x.faq?.length > 0 && (
        <>
          <H2 icon="ask">Questions</H2>
          <div className="border-t border-ink">
            {x.faq.map((f, i) => (
              <details key={f.q} className="group border-b border-line" open={i === 0}>
                <summary className="flex cursor-pointer list-none items-start justify-between gap-4 py-3.5 font-serif text-[17px] font-bold text-ink">
                  {f.q}
                  <Icon name="plus" size={18} className="mt-1 shrink-0 transition-transform group-open:rotate-45" />
                </summary>
                <p className="pb-4 text-[15.5px] leading-relaxed text-ink-2">{f.a}</p>
              </details>
            ))}
          </div>
        </>
      )}

      {x.limitations && (
        <>
          <H2 icon="info">What we don’t know yet</H2>
          <P>{x.limitations}</P>
        </>
      )}

      <p className="mt-8 border-t border-line pt-3 text-[12.5px] leading-relaxed text-muted">
        Written by RocNews with AI ({model || 'Gemini'}) in its own words, from the reports listed below
        {x.articles_read ? `, after reading ${x.articles_read} of the original articles` : ''}. It may contain errors; the original reporting is authoritative.
      </p>
    </div>
  );
}

/**
 * Before an explainer exists: what each publisher said, in its own short
 * snippet, credited and linked. Never the full article.
 */
export function StorySoFar({ sources, fallback = null }) {
  const seen = new Set();
  const items = sources.filter((s) => s.snippet && s.snippet.length > 40 && !seen.has(s.publisher) && seen.add(s.publisher)).slice(0, 4);
  if (!items.length) return fallback;
  return (
    <section aria-labelledby="so-far" className="max-w-[760px]">
      <h2 id="so-far" className="flex items-center gap-2 font-display text-[23px] font-black text-ink">
        <span className="grid h-8 w-8 place-items-center bg-red text-white" aria-hidden>
          <Icon name="list" size={17} />
        </span>
        The story so far
      </h2>
      <ol className="mt-4 space-y-5">
        {items.map((s) => (
          <li key={s.url} className="border-l-[3px] border-ink pl-4">
            <p className="font-serif text-[17px] leading-[1.65] text-ink-2">{s.snippet.length > 420 ? `${s.snippet.slice(0, 417).replace(/\s+\S*$/, '')}…` : s.snippet}</p>
            <p className="mt-1.5 text-[12.5px] text-muted">
              From{' '}
              <a
                href={s.url}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="font-semibold text-ink underline decoration-line-2 underline-offset-2 hover:decoration-ink"
              >
                {s.publisher}
              </a>
            </p>
          </li>
        ))}
      </ol>
    </section>
  );
}
