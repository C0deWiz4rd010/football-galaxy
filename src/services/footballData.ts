/**
 * Football data facade used by the query layer.
 *
 * Every source is free and needs no key. ESPN is the source for everything;
 * OpenLigaDB stands in for the Bundesliga table. The app is live-only: when
 * every source fails the promise rejects and the UI shows an honest error state.
 */
import { leagues } from '@/lib/leagues'
import { currentMatchdayFromTable, currentSeasonId, seasonInfo } from '@/lib/season'

import { isNotFoundError } from './errors'
import * as espn from './espn/league'
import * as openLigaDb from './openLigaDb/openLigaDb'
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
  const loaders = [() => espn.getLeagueSummary(leagueId)]
  if (leagueId === 'bundesliga') loaders.push(() => getOpenLigaDbLeagueSummary(params))
  return cascade(loaders)
}

/** All league matches this season (one scoreboard per month + live window). */
export function getMatches(params: FootballQueryParams = {}): Promise<Match[]> {
  return espn.getMatches(requireLeague(params.leagueId))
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
