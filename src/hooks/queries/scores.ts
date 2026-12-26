import { useCallback } from 'react'

import { queryOptions, useQueries, useQuery, type UseQueryResult } from '@tanstack/react-query'

import { useNow } from '@/hooks/useNow'
import { dayPollInterval } from '@/lib/liveScores'
import { localDayKey, shiftDay } from '@/lib/matches'
import { isAfterMidnight, matchDaysAround } from '@/lib/today'
import { getDayScores, getMonthScores, type Scores } from '@/services/espn/scores'
import { queryKeys } from '@/services/queryKeys'
import type { CompetitionId } from '@/services/types'

/** After a failed load; the page names the league meanwhile. */
const RETRY_MS = 60_000

/** Results and fixtures of other days hardly change. */
const OTHER_DAY_STALE_MS = 5 * 60_000

/** Dates hardly move, a month is large, and running scores come from the day. */
const MONTH_STALE_MS = 60 * 60_000

/** Stepping through days: a day left within this time is never requested. */
const SKIPPED_DAY_MS = 200

const isToday = (day: string) => day === localDayKey(new Date().toISOString())
/** Days whose running matches the start page shows: today, and yesterday shortly after midnight. */
const isShownLive = (day: string, now: number) => isToday(day) || (isAfterMidnight(now) && isToday(shiftDay(day, 1)))
const hasLive = (scores: Scores | undefined) => Boolean(scores?.matches.some((match) => match.status === 'LIVE'))

/**
 * One league's matches of a day. The interval follows the matches (see
 * `dayPollInterval`) and pauses while the tab is hidden; returning to the tab
 * or to the network refreshes at once.
 */
export const dayScoresQuery = (leagueId: CompetitionId | undefined, day: string) =>
  queryOptions<Scores>({
    queryKey: queryKeys.scores(leagueId, day),
    queryFn: async (context) => {
      if (!isToday(day) && !context.client.getQueryData(context.queryKey)) {
        // Reading the signal lets React Query cancel the query once nobody shows the day.
        const { signal } = context
        await new Promise((resolve) => setTimeout(resolve, SKIPPED_DAY_MS))
        signal.throwIfAborted()
      }
      return getDayScores(leagueId!, day)
    },
    enabled: Boolean(leagueId),
    staleTime: (query) => (isToday(day) || hasLive(query.state.data) ? 10_000 : OTHER_DAY_STALE_MS),
    refetchInterval: (query) => {
      const now = Date.now()
      const planned = query.state.data ? dayPollInterval(query.state.data.matches, day, now) : false
      return query.state.status === 'error' && isShownLive(day, now) ? Math.min(planned || RETRY_MS, RETRY_MS) : planned
    },
    // The pages report failures themselves, by league. Only today is worth
    // keeping for the next visit; browsing through days must not fill the storage.
    meta: { silent: true, persist: isToday(day) },
  })

/** The visitor's calendar day; moves on at midnight in an open tab. */
export function useToday(): string {
  return localDayKey(new Date(useNow()).toISOString())
}

export function useDayScores(competitionId: CompetitionId | undefined, day: string) {
  return useQuery(dayScoresQuery(competitionId, day))
}

export function useTodayScores(competitionId: CompetitionId | undefined) {
  return useDayScores(competitionId, useToday())
}

export interface ScoreBoard {
  matches: Scores['matches']
  /** Leagues whose last request failed (their matches may be missing or old). */
  failed: CompetitionId[]
  fetchedAt: number | undefined
  /** The same per league, for comparing scores (see `useNewGoals`). */
  leagueFetchedAt: Partial<Record<CompetitionId, number>>
  servedStale: boolean
  isPending: boolean
  isFetching: boolean
  refetch: () => void
}

/**
 * Joins one result per league. `results` may continue with a second round for
 * the previous day, of which only running matches count.
 */
function combineScores(leagueIds: CompetitionId[], results: Array<UseQueryResult<Scores>>): ScoreBoard {
  const leagueOf = (index: number) => leagueIds[index % leagueIds.length]!
  const leagueFetchedAt: ScoreBoard['leagueFetchedAt'] = {}
  const loaded = results.flatMap(({ data }, index) => {
    if (!data) return []
    const isPreviousDay = index >= leagueIds.length
    if (isPreviousDay && !hasLive(data)) return []
    const leagueId = leagueOf(index)
    leagueFetchedAt[leagueId] = Math.min(data.fetchedAt, leagueFetchedAt[leagueId] ?? Infinity)
    return [isPreviousDay ? { ...data, matches: data.matches.filter((match) => match.status === 'LIVE') } : data]
  })
  // Leagues without a running match are not polled, so their age says nothing about the live ones.
  const live = loaded.filter(hasLive)
  const relevant = live.length ? live : loaded
  return {
    // By id: a match whose kick-off was moved past midnight could be in both days.
    matches: [...new Map(loaded.flatMap((scores) => scores.matches).map((match) => [match.id, match])).values()],
    failed: [...new Set(results.flatMap((result, index) => (result.isError ? [leagueOf(index)] : [])))],
    fetchedAt: relevant.length ? Math.min(...relevant.map((scores) => scores.fetchedAt)) : undefined,
    leagueFetchedAt,
    servedStale: relevant.some((scores) => scores.servedStale),
    isPending: results.some((result) => result.isPending && result.fetchStatus !== 'idle'),
    isFetching: results.some((result) => result.isFetching),
    refetch: () => results.forEach((result) => void result.refetch()),
  }
}

interface DayBoardOptions {
  enabled?: boolean
  /** Also show matches of the previous day that are still running. */
  withPreviousDay?: boolean
}

/** Matches of several leagues on one day; one failing league never hides the others. */
export function useDayBoard(leagueIds: CompetitionId[], day: string, { enabled = true, withPreviousDay = false }: DayBoardOptions = {}): ScoreBoard {
  const days = withPreviousDay ? [day, shiftDay(day, -1)] : [day]
  return useQueries({
    queries: days.flatMap((shown) => leagueIds.map((leagueId) => ({ ...dayScoresQuery(leagueId, shown), enabled }))),
    combine: useCallback((results: Array<UseQueryResult<Scores>>) => combineScores(leagueIds, results), [leagueIds]),
  })
}

/** `YYYYMM` of the month `offset` months after the day's month. */
function monthAfter(day: string, offset: number): string {
  const [year, month] = day.split('-').map(Number) as [number, number]
  return new Date(Date.UTC(year, month - 1 + offset, 1)).toISOString().slice(0, 7).replace('-', '')
}

function useMonthBoard(leagueIds: CompetitionId[], month: string, enabled: boolean) {
  const board = useQueries({
    queries: leagueIds.map((leagueId) =>
      queryOptions<Scores>({
        queryKey: queryKeys.scores(leagueId, month),
        queryFn: () => getMonthScores(leagueId, month),
        enabled,
        staleTime: MONTH_STALE_MS,
        meta: { silent: true, persist: false },
      }),
    ),
    combine: useCallback(
      (results: Array<UseQueryResult<Scores>>) => ({
        ...combineScores(leagueIds, results),
        // Idle counts as pending: right after enabling, useQueries still hands out
        // the combined result from before, which would set off the next month too.
        isPending: results.some((result) => result.isPending),
      }),
      [leagueIds],
    ),
  })
  return { ...board, enabled }
}

/**
 * Finds the match days around a day without matches. Months are large, so the
 * next one is only loaded when the one before has no later match; three months
 * ahead cover the summer break.
 */
export function useMatchDaySearch(leagueIds: CompetitionId[], day: string) {
  const goesOn = (board: ReturnType<typeof useMonthBoard>) =>
    // With every league failing, more requests would not find anything either.
    board.enabled && !board.isPending && board.failed.length < leagueIds.length && !matchDaysAround(board.matches, day).next
  const first = useMonthBoard(leagueIds, monthAfter(day, 0), true)
  const second = useMonthBoard(leagueIds, monthAfter(day, 1), goesOn(first))
  const third = useMonthBoard(leagueIds, monthAfter(day, 2), goesOn(second))
  const fourth = useMonthBoard(leagueIds, monthAfter(day, 3), goesOn(third))

  const used = [first, second, third, fourth].filter((board) => board.enabled)
  const matches = used.flatMap((board) => board.matches)
  return {
    matches,
    ...matchDaysAround(matches, day),
    failed: [...new Set(used.flatMap((board) => board.failed))],
    isPending: used.some((board) => board.isPending),
    refetch: () => used.forEach((board) => board.refetch()),
  }
}
