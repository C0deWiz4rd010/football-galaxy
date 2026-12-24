/**
 * Football data facade used by the query layer.
 *
 * ESPN (keyless) is the primary source for everything. Where an independent
 * source exists it is tried next, so one broken upstream never blanks a page:
 * football-data.org (key held by the proxy) for tables, scorers and matches,
 * and OpenLigaDB for the Bundesliga table. The app is live-only: when every
 * source fails the promise rejects and the UI shows an honest error state.
 */
import { pairClubs } from '@/lib/clubMatching'
import { leagues } from '@/lib/leagues'
import { currentMatchdayFromTable, currentSeasonId, seasonInfo } from '@/lib/season'

import { isNotFoundError } from './errors'
import * as espn from './espn/league'
import * as fdOrg from './footballDataOrg'
import * as openLigaDb from './openLigaDb/openLigaDb'
import type { MatchdayIndex } from '@/lib/matchdays'
import type { FootballQueryParams, LeagueId, LeagueSummary, Match, Player, Squad, Team } from './types'

/**
 * Runs loaders in order and returns the first success. A not-found answer is
 * final: other sources use different ids, so asking them cannot help.
 */
export async function cascade<T>(loaders: Array<() => Promise<T>>): Promise<T> {
  let lastError: unknown = new Error('No loaders provided')
  for (const loader of loaders) {
    try {
      return await loader()
    } catch (error) {
      if (isNotFoundError(error)) throw error
      lastError = error
    }
  }
  throw lastError instanceof Error ? lastError : new Error(String(lastError))
}

function requireLeague(leagueId: LeagueId | undefined): LeagueId {
  if (!leagueId) throw new Error('A league id is required.')
  return leagueId
}

async function getFootballDataOrgLeagueSummary(params: FootballQueryParams): Promise<LeagueSummary> {
  const leagueId = requireLeague(params.leagueId)
  const [standings, topScorers, topAssists, recentMatches] = await Promise.all([
    fdOrg.getStandings(params),
    fdOrg.getTopScorers(params),
    fdOrg.getTopAssists(params),
    fdOrg.getMatches(params),
  ])
  return {
    league: leagues.find((item) => item.id === leagueId)!,
    season: {
      ...seasonInfo(params.season ?? currentSeasonId()),
      currentMatchday: currentMatchdayFromTable(standings, recentMatches),
    },
    standings,
    topScorers,
    topAssists,
    playerPool: topScorers.map(({ player, team }) => ({ player, team })),
    recentMatches,
    teams: standings.map((standing) => standing.team),
    lastUpdated: new Date(fdOrg.standingsFetchedAt(params)).toISOString(),
    source: 'football-data.org',
  }
}

/** Last resort for the Bundesliga: only the table, everything else reported as unavailable. */
async function getOpenLigaDbLeagueSummary(params: FootballQueryParams): Promise<LeagueSummary> {
  const standings = await openLigaDb.getStandings(params)
  return {
    league: leagues.find((item) => item.id === 'bundesliga')!,
    season: { ...seasonInfo(params.season ?? currentSeasonId()), currentMatchday: currentMatchdayFromTable(standings, []) },
    standings,
    topScorers: [],
    topAssists: [],
    playerPool: [],
    recentMatches: [],
    teams: standings.map((standing) => standing.team),
    lastUpdated: new Date(openLigaDb.standingsFetchedAt(params)).toISOString(),
    source: 'OpenLigaDB',
    unavailable: ['fixtures', 'leaders'],
  }
}

export function getLeagueSummary(params: FootballQueryParams = {}): Promise<LeagueSummary> {
  const leagueId = requireLeague(params.leagueId)
  const loaders = [() => espn.getLeagueSummary(leagueId), () => getFootballDataOrgLeagueSummary(params)]
  if (leagueId === 'bundesliga') loaders.push(() => getOpenLigaDbLeagueSummary(params))
  return cascade(loaders)
}

/** All league matches this season (results from every club schedule + live window). */
export function getMatches(params: FootballQueryParams = {}): Promise<Match[]> {
  const leagueId = requireLeague(params.leagueId)
  return cascade([() => espn.getMatches(leagueId), () => getFootballDataOrgMatches(leagueId, params)])
}

/** Pages and favourites know clubs by their ESPN id, so the fallback has to speak it too. */
async function getFootballDataOrgMatches(leagueId: LeagueId, params: FootballQueryParams): Promise<Match[]> {
  const [matches, teams] = await Promise.all([
    fdOrg.getMatches(params),
    // Without ESPN altogether the table comes from the same source and the ids fit as they are.
    espn.getLeagueSummary(leagueId).then((summary) => summary.teams, () => []),
  ])
  const clubs = new Map(matches.flatMap((match) => [match.homeTeam, match.awayTeam]).map((team) => [team.id, { id: team.id, names: [team.name] }]))
  const { pairs } = pairClubs(teams.map((team) => ({ team, names: [team.name] })), [...clubs.values()])
  const teamOf = new Map(pairs.map(({ left, right }) => [right.id, left.team]))
  return matches.map((match) => ({ ...match, homeTeam: teamOf.get(match.homeTeam.id) ?? match.homeTeam, awayTeam: teamOf.get(match.awayTeam.id) ?? match.awayTeam }))
}

/** Matchday numbers for `withMatchdays`; only football-data.org has them for all five leagues. */
export function getMatchdays(params: FootballQueryParams = {}): Promise<MatchdayIndex> {
  return fdOrg.getMatchdays(params)
}

// Team, squad and player pages are keyed by ESPN ids, so they have no
// alternative source.
export function getTeam(params: FootballQueryParams = {}): Promise<Team> {
  return espn.getTeam(requireLeague(params.leagueId), params.teamId)
}


export function getSquad(params: FootballQueryParams = {}): Promise<Squad> {
  return espn.getSquad(requireLeague(params.leagueId), params.teamId)
}

export function getPlayer(params: FootballQueryParams = {}): Promise<Player> {
  return espn.getPlayer(requireLeague(params.leagueId), params.playerId)
}

export { forgetLeague, formFromMatches, withRecentForm } from './espn/league'
