import Link from 'next/link';
import { sportsData } from '@/lib/data/misc';
import { sportsProvidersConfigured } from '@/lib/sports/sync';
import { formatDateTime, formatTime, timeAgo } from '@/lib/format';
import { Notice, SectionHeader } from '@/components/ui/Primitives';

const ATTRIBUTION = {
  'football-data': 'Football data provided by the Football-Data.org API',
  cricketdata: 'Cricket data provided by CricketData.org',
};

export const SPORT_NAV = [
  ['/sports', 'All sports'],
  ['/sports/football', 'Football'],
  ['/sports/cricket', 'Cricket'],
  ['/sports/motorsport', 'Motorsport'],
  ['/sports/tennis', 'Tennis'],
  ['/sports/more', 'More'],
];

export function SportsNav({ active }) {
  return (
    <nav aria-label="Sports" className="scrollbar-none mb-6 flex gap-2 overflow-x-auto">
      {SPORT_NAV.map(([href, label]) => (
        <Link key={href} href={href} aria-current={active === href ? 'page' : undefined} className={`whitespace-nowrap rounded-full border px-3 py-1 text-[13px] font-semibold ${active === href ? 'border-ink bg-ink text-paper' : 'border-line bg-card text-ink-2 hover:text-green'}`}>
          {label}
        </Link>
      ))}
    </nav>
  );
}

function Row({ f }) {
  const live = f.status === 'live';
  return (
    <li className="flex items-center gap-3 px-3 py-2.5 text-[13.5px]">
      <div className="w-14 shrink-0 text-[12px] font-semibold text-muted">{live ? <span className="text-red">LIVE</span> : f.status === 'finished' ? 'FT' : formatTime(f.starts_at)}</div>
      <div className="min-w-0 flex-1">
        <div className="flex justify-between gap-2">
          <span className="truncate font-semibold">{f.home_name}</span>
          <span className="font-bold tabular-nums">{f.home_score ?? ''}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="truncate font-semibold">{f.away_name}</span>
          <span className="font-bold tabular-nums">{f.away_score ?? ''}</span>
        </div>
        <div className="truncate text-[11.5px] text-muted">
          {f.competition}
          {f.result_text ? ` · ${f.result_text}` : ''}
          {f.status === 'scheduled' ? ` · ${formatDateTime(f.starts_at)}` : ''}
        </div>
      </div>
    </li>
  );
}

/** Fixtures/results ONLY from licensed providers. Never simulated. */
export default async function Fixtures({ sport = null }) {
  const configured = sportsProvidersConfigured();
  const anyConfigured = sport === 'football' ? configured.football : sport === 'cricket' ? configured.cricket : configured.football || configured.cricket;
  const data = await sportsData(sport);
  const providers = [...new Set([...data.fixtures, ...data.results].map((f) => f.provider))];
  if (!data.fixtures.length && !data.results.length) {
    return (
      <section>
        <SectionHeader title="Fixtures & results" />
        <Notice tone="info">
          {anyConfigured
            ? 'No fixtures from our licensed data provider in the current window. Data refreshes every 30 minutes.'
            : 'Live scores and fixtures appear once a licensed sports data provider is connected for this deployment. RocNews never shows simulated or scraped scores — sports news below comes from verified publishers.'}
        </Notice>
      </section>
    );
  }
  const synced = data.providers.map((p) => p.last_synced).filter(Boolean).sort().pop();
  return (
    <section>
      <SectionHeader title="Fixtures & results" description={synced ? `Updated ${timeAgo(synced)} — scores may lag the live broadcast.` : undefined} />
      {data.fixtures.length > 0 && (
        <>
          <div className="kicker mb-1">Upcoming & live</div>
          <ul className="card mb-4 divide-y divide-line">{data.fixtures.slice(0, 12).map((f) => <Row key={f.id} f={f} />)}</ul>
        </>
      )}
      {data.results.length > 0 && (
        <>
          <div className="kicker mb-1">Recent results</div>
          <ul className="card divide-y divide-line">{data.results.slice(0, 10).map((f) => <Row key={f.id} f={f} />)}</ul>
        </>
      )}
      <p className="mt-2 text-[11.5px] text-muted">{providers.map((p) => ATTRIBUTION[p] || p).join(' · ')}</p>
    </section>
  );
}
