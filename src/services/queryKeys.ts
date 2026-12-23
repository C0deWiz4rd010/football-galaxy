import type { LeagueId } from './types'
import type { WorldCupQueryName, WorldCupQueryParams } from './worldCup/types'

/**
 * Query key factory. Keys are hierarchical so whole areas can be invalidated
 * at once (e.g. `queryKeys.football.league(id)` matches every query of a league).
 */
export const queryKeys = {
  football: {
    all: ['football'] as const,
    league: (leagueId: LeagueId | undefined, season: string) => ['football', leagueId, season] as const,
    summary: (leagueId: LeagueId | undefined, season: string) => [...queryKeys.football.league(leagueId, season), 'summary'] as const,
    matches: (leagueId: LeagueId | undefined, season: string) => [...queryKeys.football.league(leagueId, season), 'matches'] as const,
    matchdays: (leagueId: LeagueId | undefined, season: string) => [...queryKeys.football.league(leagueId, season), 'matchdays'] as const,
    team: (leagueId: LeagueId | undefined, season: string, teamId: string | undefined) =>
      [...queryKeys.football.league(leagueId, season), 'team', teamId] as const,
    squad: (leagueId: LeagueId | undefined, season: string, teamId: string | undefined) =>
      [...queryKeys.football.league(leagueId, season), 'squad', teamId] as const,
    player: (leagueId: LeagueId | undefined, season: string, playerId: string | undefined) =>
      [...queryKeys.football.league(leagueId, season), 'player', playerId] as const,
  },
  /** `day` is a local calendar day (`YYYY-MM-DD`) or 'latest'. */
  scores: (leagueId: LeagueId | undefined, day: string) => ['scores', leagueId, day] as const,
  match: (leagueId: LeagueId | undefined, matchId: string | undefined) => ['match', leagueId, matchId] as const,
  worldCup: (name: WorldCupQueryName, params: WorldCupQueryParams = {}) => ['world-cup-2026', name, params] as const,
  search: (query: string) => ['search', query] as const,
  proxyHealth: (url: string | null) => ['proxy-health', url] as const,
}

/**
 * How long each kind of data counts as fresh. Tables move with every result,
 * schedules and rosters a few times a week, club metadata almost never.
 */
export const staleTimes = {
  table: 5 * 60_000,
  schedule: 15 * 60_000,
  /** A fixture keeps its matchday all season. */
  matchdays: 24 * 60 * 60_000,
  roster: 30 * 60_000,
  clubMetadata: 6 * 60 * 60_000,
  search: 10 * 60_000,
} as const
