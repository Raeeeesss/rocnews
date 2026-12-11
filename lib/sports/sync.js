import { getSql } from '../db/index.js';
import { fetchJson } from '../ingestion/fetcher.js';
import { log } from '../log.js';

/**
 * Licensed sports data providers. Nothing here is simulated: without an API
 * key the job reports "not configured" and the Sports Centre shows news only.
 *
 * football-data.org (v4): https://www.football-data.org/documentation
 *   Free tier ≈ 10 requests/min → requests are spaced 6.5s apart.
 *   Attribution required: "Football data provided by the Football-Data.org API".
 * CricketData.org (cricapi v1): adapter implemented but UNTESTED without a key.
 */

export const FOOTBALL_COMPETITIONS = ['PL', 'CL', 'PD', 'BL1', 'SA', 'FL1'];
const FD_STATUS = { SCHEDULED: 'scheduled', TIMED: 'scheduled', IN_PLAY: 'live', PAUSED: 'live', LIVE: 'live', FINISHED: 'finished', AWARDED: 'finished', POSTPONED: 'postponed', CANCELLED: 'cancelled', SUSPENDED: 'suspended' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function mapFootballMatch(m) {
  return {
    provider_id: String(m.id),
    starts_at: m.utcDate ? new Date(m.utcDate) : null,
    status: FD_STATUS[m.status] || 'unknown',
    home_name: m.homeTeam?.name || m.homeTeam?.shortName || 'TBC',
    away_name: m.awayTeam?.name || m.awayTeam?.shortName || 'TBC',
    home_score: m.score?.fullTime?.home != null ? String(m.score.fullTime.home) : null,
    away_score: m.score?.fullTime?.away != null ? String(m.score.fullTime.away) : null,
    matchday: m.matchday ?? null,
    stage: m.stage ?? null,
    venue: m.venue ?? null,
    home: m.homeTeam,
    away: m.awayTeam,
  };
}

async function upsertTeam(sql, provider, t, sport) {
  if (!t?.id) return null;
  const [row] = await sql`
    insert into teams (provider, provider_id, name, short_name, tla, sport, country)
    values (${provider}, ${String(t.id)}, ${t.name || t.shortName || 'Unknown'}, ${t.shortName ?? null}, ${t.tla ?? null}, ${sport}, ${t.area?.code ?? null})
    on conflict (provider, provider_id) do update set name = excluded.name, short_name = excluded.short_name, tla = excluded.tla
    returning id`;
  return row.id;
}

async function syncFootballData(sql, key) {
  const headers = { 'X-Auth-Token': key };
  const from = new Date(Date.now() - 2 * 86400000).toISOString().slice(0, 10);
  const to = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
  const stats = { competitions: 0, fixtures: 0, standings: 0, errors: [] };
  for (const code of FOOTBALL_COMPETITIONS) {
    try {
      const res = await fetchJson(`https://api.football-data.org/v4/competitions/${code}/matches?dateFrom=${from}&dateTo=${to}`, { checkRobots: false, headers, retries: 1 });
      const comp = res.json?.competition;
      if (!comp) continue;
      const [c] = await sql`
        insert into competitions (provider, provider_id, code, name, sport, area, season)
        values ('football-data', ${String(comp.id)}, ${comp.code ?? code}, ${comp.name}, 'football', ${res.json?.matches?.[0]?.area?.name ?? null},
          ${res.json?.filters?.season ?? null})
        on conflict (provider, provider_id) do update set name = excluded.name, code = excluded.code, updated_at = now()
        returning id`;
      stats.competitions++;
      for (const raw of res.json.matches || []) {
        const m = mapFootballMatch(raw);
        const homeId = await upsertTeam(sql, 'football-data', m.home, 'football');
        const awayId = await upsertTeam(sql, 'football-data', m.away, 'football');
        await sql`
          insert into fixtures (provider, provider_id, competition_id, sport, home_team_id, away_team_id, home_name, away_name,
            starts_at, status, home_score, away_score, venue, matchday, stage, last_synced_at)
          values ('football-data', ${m.provider_id}, ${c.id}, 'football', ${homeId}, ${awayId}, ${m.home_name}, ${m.away_name},
            ${m.starts_at}, ${m.status}, ${m.home_score}, ${m.away_score}, ${m.venue}, ${m.matchday}, ${m.stage}, now())
          on conflict (provider, provider_id) do update set status = excluded.status, home_score = excluded.home_score,
            away_score = excluded.away_score, starts_at = excluded.starts_at, last_synced_at = now()`;
        stats.fixtures++;
      }
      await sleep(6500);
      if (['CL'].includes(code)) continue; // cup format: standings are per group
      const st = await fetchJson(`https://api.football-data.org/v4/competitions/${code}/standings`, { checkRobots: false, headers, retries: 1 });
      const table = st.json?.standings?.find((s) => s.type === 'TOTAL')?.table || [];
      for (const row of table) {
        const teamId = await upsertTeam(sql, 'football-data', row.team, 'football');
        await sql`
          insert into standings (competition_id, team_id, position, played, won, drawn, lost, goals_for, goals_against, points, form, updated_at)
          values (${c.id}, ${teamId}, ${row.position}, ${row.playedGames}, ${row.won}, ${row.draw}, ${row.lost}, ${row.goalsFor},
            ${row.goalsAgainst}, ${row.points}, ${row.form ?? null}, now())
          on conflict (competition_id, team_id) do update set position = excluded.position, played = excluded.played, won = excluded.won,
            drawn = excluded.drawn, lost = excluded.lost, goals_for = excluded.goals_for, goals_against = excluded.goals_against,
            points = excluded.points, form = excluded.form, updated_at = now()`;
        stats.standings++;
      }
      await sleep(6500);
    } catch (err) {
      stats.errors.push(`${code}: ${err.message}`);
      log.warn('sports.football_data_failed', { code, error: err.message });
      await sleep(6500);
    }
  }
  return stats;
}

export function mapCricketMatch(m) {
  const teams = m.teams || [];
  const scoreFor = (team) =>
    (m.score || [])
      .filter((s) => String(s.inning || '').toLowerCase().startsWith(String(team || '').toLowerCase()))
      .map((s) => `${s.r}/${s.w} (${s.o} ov)`)
      .join(' & ') || null;
  return {
    provider_id: String(m.id),
    competition: m.series_id ? String(m.series_id) : null,
    competition_name: m.name ? String(m.name).split(',').slice(-1)[0].trim() : m.matchType || 'Cricket',
    home_name: teams[0] || 'TBC',
    away_name: teams[1] || 'TBC',
    starts_at: m.dateTimeGMT ? new Date(`${m.dateTimeGMT}Z`) : null,
    status: m.matchEnded ? 'finished' : m.matchStarted ? 'live' : 'scheduled',
    home_score: scoreFor(teams[0]),
    away_score: scoreFor(teams[1]),
    result_text: m.status || null,
    venue: m.venue || null,
  };
}

async function syncCricketData(sql, key) {
  const res = await fetchJson(`https://api.cricapi.com/v1/currentMatches?apikey=${encodeURIComponent(key)}&offset=0`, { checkRobots: false, retries: 1 });
  if (res.json?.status && res.json.status !== 'success') throw new Error(`CricketData: ${res.json.status} ${res.json.reason || ''}`.trim());
  let fixtures = 0;
  for (const raw of res.json?.data || []) {
    const m = mapCricketMatch(raw);
    let compId = null;
    if (m.competition) {
      const [c] = await sql`
        insert into competitions (provider, provider_id, name, sport) values ('cricketdata', ${m.competition}, ${m.competition_name}, 'cricket')
        on conflict (provider, provider_id) do update set updated_at = now() returning id`;
      compId = c.id;
    }
    await sql`
      insert into fixtures (provider, provider_id, competition_id, sport, home_name, away_name, starts_at, status, home_score, away_score, result_text, venue, last_synced_at)
      values ('cricketdata', ${m.provider_id}, ${compId}, 'cricket', ${m.home_name}, ${m.away_name}, ${m.starts_at}, ${m.status},
        ${m.home_score}, ${m.away_score}, ${m.result_text}, ${m.venue}, now())
      on conflict (provider, provider_id) do update set status = excluded.status, home_score = excluded.home_score,
        away_score = excluded.away_score, result_text = excluded.result_text, last_synced_at = now()`;
    fixtures++;
  }
  return { fixtures };
}

export function sportsProvidersConfigured() {
  return { football: Boolean(process.env.FOOTBALL_DATA_API_KEY), cricket: Boolean(process.env.CRICKETDATA_API_KEY) };
}

export async function runSportsSync() {
  const sql = getSql();
  const out = {};
  if (process.env.FOOTBALL_DATA_API_KEY) out.football = await syncFootballData(sql, process.env.FOOTBALL_DATA_API_KEY);
  else out.football = 'not configured (FOOTBALL_DATA_API_KEY)';
  if (process.env.CRICKETDATA_API_KEY) {
    try {
      out.cricket = await syncCricketData(sql, process.env.CRICKETDATA_API_KEY);
    } catch (err) {
      out.cricket = { error: err.message };
    }
  } else out.cricket = 'not configured (CRICKETDATA_API_KEY)';
  return out;
}
