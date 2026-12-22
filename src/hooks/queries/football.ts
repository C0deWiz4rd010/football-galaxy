import { useCallback } from 'react'

import { queryOptions, useQueries, useQuery } from '@tanstack/react-query'

import { useDataSource } from '@/contexts/DataSourceContext'
import { withMatchdays, type MatchdayIndex } from '@/lib/matchdays'
import * as football from '@/services/footballData'
import { queryKeys, staleTimes } from '@/services/queryKeys'
import type { LeagueId, LeagueSummary, Match, Player, Squad, Standing, Team } from '@/services/types'

/** Query option builders: shared by hooks and route prefetching. */
export const footballQueries = {
  summary: (leagueId: LeagueId | undefined, season: string) =>
    queryOptions<LeagueSummary>({
      queryKey: queryKeys.football.summary(leagueId, season),
      queryFn: () => football.getLeagueSummary({ leagueId, season }),
      enabled: Boolean(leagueId),
      staleTime: staleTimes.table,
    }),
  standings: (leagueId: LeagueId | undefined, season: string) =>
    queryOptions<Standing[]>({
      queryKey: queryKeys.football.standings(leagueId, season),
      queryFn: () => football.getStandings({ leagueId, season }),
      enabled: Boolean(leagueId),
      staleTime: staleTimes.table,
    }),
  matches: (leagueId: LeagueId | undefined, season: string) =>
    queryOptions<Match[]>({
      queryKey: queryKeys.football.matches(leagueId, season),
      queryFn: () => football.getMatches({ leagueId, season }),
      enabled: Boolean(leagueId),
      staleTime: staleTimes.schedule,
    }),
  matchdays: (leagueId: LeagueId | undefined, season: string) =>
    queryOptions<MatchdayIndex>({
      queryKey: queryKeys.football.matchdays(leagueId, season),
      queryFn: () => football.getMatchdays({ leagueId, season }),
      enabled: Boolean(leagueId),
      staleTime: staleTimes.matchdays,
      // Optional extra: without it rounds are labelled by their dates.
      retry: false,
      meta: { silent: true },
    }),
  team: (leagueId: LeagueId | undefined, season: string, teamId: string | undefined) =>
    queryOptions<Team>({
      queryKey: queryKeys.football.team(leagueId, season, teamId),
      queryFn: () => football.getTeam({ leagueId, season, teamId }),
      enabled: Boolean(leagueId && teamId),
      staleTime: staleTimes.clubMetadata,
    }),
  squad: (leagueId: LeagueId | undefined, season: string, teamId: string | undefined) =>
    queryOptions<Squad>({
      queryKey: queryKeys.football.squad(leagueId, season, teamId),
      queryFn: () => football.getSquad({ leagueId, season, teamId }),
      enabled: Boolean(leagueId && teamId),
      staleTime: staleTimes.roster,
    }),
  player: (leagueId: LeagueId | undefined, season: string, playerId: string | undefined) =>
    queryOptions<Player>({
      queryKey: queryKeys.football.player(leagueId, season, playerId),
      queryFn: () => football.getPlayer({ leagueId, season, playerId }),
      enabled: Boolean(leagueId && playerId),
      staleTime: staleTimes.roster,
    }),
}


export function useLeagueSummary(leagueId: LeagueId | undefined) {
  const { season } = useDataSource()
  return useQuery(footballQueries.summary(leagueId, season))
}

export function useStandings(leagueId: LeagueId | undefined) {
  const { season } = useDataSource()
  return useQuery(footballQueries.standings(leagueId, season))
}

/** The season's matches; matchday numbers join in when their (slower) source has answered. */
export function useMatches(leagueId: LeagueId | undefined) {
  const { season } = useDataSource()
  const { data: matchdays } = useQuery(footballQueries.matchdays(leagueId, season))
  return useQuery({
    ...footballQueries.matches(leagueId, season),
    select: useCallback((matches: Match[]) => withMatchdays(matches, matchdays), [matchdays]),
  })
}

export function useTeam(leagueId: LeagueId | undefined, teamId: string | undefined) {
  const { season } = useDataSource()
  return useQuery(footballQueries.team(leagueId, season, teamId))
}

export function useSquad(leagueId: LeagueId | undefined, teamId: string | undefined) {
  const { season } = useDataSource()
  return useQuery(footballQueries.squad(leagueId, season, teamId))
}

export function usePlayer(leagueId: LeagueId | undefined, playerId: string | undefined) {
  const { season } = useDataSource()
  return useQuery(footballQueries.player(leagueId, season, playerId))
}

/**
 * One club's fixtures and results: a view on the league's season query, so the
 * team and player pages share its cache with the dashboard (no extra requests).
 */
export function useTeamMatches(leagueId: LeagueId | undefined, teamId: string | undefined) {
  const { season } = useDataSource()
  const { data: matchdays } = useQuery(footballQueries.matchdays(leagueId, season))
  return useQuery({
    ...footballQueries.matches(leagueId, season),
    enabled: Boolean(leagueId && teamId),
    select: useCallback(
      (matches: Match[]) =>
        withMatchdays(matches, matchdays).filter((match) => match.homeTeam.id === teamId || match.awayTeam.id === teamId),
      [matchdays, teamId],
    ),
  })
}

/**
 * Summaries for several leagues at once (explorers, compare). Each league is
 * its own cached query, so switching filters never refetches loaded leagues.
 */
export function useLeagueSummaries(leagueIds: LeagueId[]) {
  const { season } = useDataSource()
  return useQueries({
    queries: leagueIds.map((leagueId) => footballQueries.summary(leagueId, season)),
    combine: (results) => ({
      summaries: results.flatMap((result) => (result.data ? [result.data] : [])),
      isPending: results.some((result) => result.isPending),
      isError: results.length > 0 && results.every((result) => result.isError),
      failedCount: results.filter((result) => result.isError).length,
      refetch: () => results.forEach((result) => void result.refetch()),
    }),
  })
}
