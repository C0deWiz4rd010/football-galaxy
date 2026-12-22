import { useCallback, useMemo } from 'react'

import { queryOptions, useQueries, useQuery, type UseQueryResult } from '@tanstack/react-query'

import { useNow } from '@/hooks/useNow'
import { pollInterval } from '@/lib/liveScores'
import { localDayKey } from '@/lib/matches'
import { getDayScores, getLatestScores, type Scores } from '@/services/espn/scores'
import { queryKeys } from '@/services/queryKeys'
import type { LeagueId } from '@/services/types'

/** After a failed load; the page names the league meanwhile. */
const RETRY_MS = 60_000

/**
 * One league's matches of a day. The interval follows the matches (see
 * `pollInterval`) and pauses while the tab is hidden; returning to the tab or
 * to the network refreshes at once.
 */
export const dayScoresQuery = (leagueId: LeagueId | undefined, day: string) =>
  queryOptions<Scores>({
    queryKey: queryKeys.scores(leagueId, day),
    queryFn: () => getDayScores(leagueId!, day),
    enabled: Boolean(leagueId),
    staleTime: 10_000,
    refetchInterval: (query) => {
      const planned = query.state.data ? pollInterval(query.state.data.matches, Date.now()) : false
      return query.state.status === 'error' ? Math.min(planned || RETRY_MS, RETRY_MS) : planned
    },
    // The pages report failures themselves, by league.
    meta: { silent: true },
  })

/** The visitor's calendar day; moves on at midnight in an open tab. */
export function useToday(): string {
  return localDayKey(new Date(useNow()).toISOString())
}

export function useTodayScores(leagueId: LeagueId | undefined) {
  return useQuery(dayScoresQuery(leagueId, useToday()))
}

export interface ScoreBoard {
  matches: Scores['matches']
  /** Leagues whose last request failed (their matches may be missing or old). */
  failed: LeagueId[]
  fetchedAt: number | undefined
  servedStale: boolean
  isPending: boolean
  isFetching: boolean
  refetch: () => void
}

function combineScores(leagueIds: LeagueId[], results: Array<UseQueryResult<Scores>>): ScoreBoard {
  const loaded = results.flatMap((result) => (result.data ? [result.data] : []))
  // Leagues without a running match are not polled, so their age says nothing about the live ones.
  const live = loaded.filter((scores) => scores.matches.some((match) => match.status === 'LIVE'))
  const relevant = live.length ? live : loaded
  return {
    matches: loaded.flatMap((scores) => scores.matches),
    failed: leagueIds.filter((_, index) => results[index]?.isError),
    fetchedAt: relevant.length ? Math.min(...relevant.map((scores) => scores.fetchedAt)) : undefined,
    servedStale: relevant.some((scores) => scores.servedStale),
    isPending: results.some((result) => result.isPending && result.fetchStatus !== 'idle'),
    isFetching: results.some((result) => result.isFetching),
    refetch: () => results.forEach((result) => void result.refetch()),
  }
}

/** Today's matches of several leagues; one failing league never hides the others. */
export function useTodayBoard(leagueIds: LeagueId[]): ScoreBoard {
  const day = useToday()
  return useQueries({
    queries: leagueIds.map((leagueId) => dayScoresQuery(leagueId, day)),
    combine: useCallback((results: Array<UseQueryResult<Scores>>) => combineScores(leagueIds, results), [leagueIds]),
  })
}

/** The last match day of each league, for days without matches. */
export function useLatestBoard(leagueIds: LeagueId[], enabled: boolean): ScoreBoard {
  const queries = useMemo(
    () =>
      leagueIds.map((leagueId) =>
        queryOptions<Scores>({
          queryKey: queryKeys.scores(leagueId, 'latest'),
          queryFn: () => getLatestScores(leagueId),
          enabled,
          staleTime: 60_000,
          meta: { silent: true },
        }),
      ),
    [leagueIds, enabled],
  )
  return useQueries({
    queries,
    combine: useCallback((results: Array<UseQueryResult<Scores>>) => combineScores(leagueIds, results), [leagueIds]),
  })
}
