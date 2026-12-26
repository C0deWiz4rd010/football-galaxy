import { useCallback, useMemo } from 'react'

import { queryOptions, useQuery } from '@tanstack/react-query'

import { useNewGoals } from '@/hooks/useNewGoals'
import { useLeagueTable } from '@/hooks/queries/football'
import { useClubLeagues } from '@/hooks/queries/cups'
import { useDayScores, useToday } from '@/hooks/queries/scores'
import { isCupId } from '@/lib/competitions'
import { withClubLeagues } from '@/lib/cups'
import { isLeagueId } from '@/lib/leagues'
import { currentMatch, dayPollInterval } from '@/lib/liveScores'
import { localDayKey } from '@/lib/matches'
import { isNotFoundError } from '@/services/errors'
import { getMatchDetails } from '@/services/espn/match'
import { queryKeys } from '@/services/queryKeys'
import type { CompetitionId, MatchDetails } from '@/services/types'

const RETRY_MS = 60_000
/** Attendance and statistics are still corrected in the hours after a match. */
const SETTLED_MS = 6 * 3_600_000

/** A settled result no longer changes, a match of other days hardly, today's all the time. */
function staleTimeOf(details: MatchDetails | undefined, now: number): number {
  if (!details) return 0
  const { status, utcDate } = details.match
  if (status === 'LIVE' || localDayKey(utcDate) === localDayKey(new Date(now).toISOString())) return 10_000
  return status === 'FINISHED' && now - Date.parse(utcDate) > SETTLED_MS ? 60 * 60_000 : 5 * 60_000
}

/** One match with line-ups, statistics and events; polled like the day's scores (see `dayPollInterval`). */
export const matchDetailsQuery = (leagueId: CompetitionId | undefined, matchId: string | undefined) =>
  queryOptions<MatchDetails>({
    queryKey: queryKeys.match(leagueId, matchId),
    queryFn: () => getMatchDetails(leagueId!, matchId!),
    enabled: Boolean(leagueId && matchId),
    staleTime: (query) => staleTimeOf(query.state.data, Date.now()),
    refetchInterval: (query) => {
      const { data, error, status } = query.state
      if (isNotFoundError(error)) return false
      const planned = data ? dayPollInterval([data.match], localDayKey(data.match.utcDate), Date.now()) : false
      return status === 'error' ? Math.min(planned || RETRY_MS, RETRY_MS) : planned
    },
    // The page reports failures itself, and details of many matches must not fill the storage.
    meta: { silent: true, persist: false },
  })

/**
 * Everything the match page shows. Score, minute and status come from the same
 * place as on every other page (`currentMatch`); the details add what only
 * they know. The season list delivers the head of the page before they arrive.
 * A cup match has no such list; the scores of its day tell leg and aggregate.
 */
export function useMatchCenter(leagueId: CompetitionId | undefined, matchId: string | undefined) {
  const detailsQuery = useQuery(matchDetailsQuery(leagueId, matchId))
  const isCup = isCupId(leagueId)
  const table = useLeagueTable(isLeagueId(leagueId) ? leagueId : undefined)
  const details = detailsQuery.data
  const today = useToday()
  const scores = useDayScores(leagueId, isCup && details ? localDayKey(details.match.utcDate) : today)
  const leagueOf = useClubLeagues(isCup)

  const listed = table.matches?.find((match) => match.id === matchId)
  const scored = scores.isError ? undefined : scores.data?.matches.find((match) => match.id === matchId)
  const match = useMemo(() => {
    const current = currentMatch(listed, scored, details?.match)
    return current && withClubLeagues([current], leagueOf)[0]
  }, [listed, scored, details, leagueOf])

  const fetchedAt = (match?.status === 'LIVE' && scored ? scores.data?.fetchedAt : undefined) ?? details?.fetchedAt ?? scores.data?.fetchedAt
  const board = useMemo(
    () => ({ matches: match ? [match] : [], leagueFetchedAt: match && fetchedAt ? { [match.leagueId]: fetchedAt } : {} }),
    [match, fetchedAt],
  )
  const newGoals = useNewGoals(board)

  const { refetch: refetchDetails } = detailsQuery
  const { refetch: refetchScores } = scores
  return {
    match,
    details,
    table,
    /** Neither the details nor a list that may know the match have answered yet. */
    isPending: detailsQuery.isPending || (!isCup && table.matchesQuery.isPending),
    /** The last load failed; `details` may still hold the state before. */
    isError: detailsQuery.isError,
    /** The feed does not know this match. */
    notFound: isNotFoundError(detailsQuery.error),
    isFetching: detailsQuery.isFetching || scores.isFetching,
    fetchedAt,
    servedStale: Boolean(details?.servedStale || (scored && scores.data?.servedStale)),
    /** A goal was seen in the last seconds: highlight and announce it. */
    newGoal: match ? newGoals.has(match.id) : false,
    refetch: useCallback(() => {
      void refetchDetails()
      void refetchScores()
    }, [refetchDetails, refetchScores]),
  }
}
export type MatchCenter = ReturnType<typeof useMatchCenter>
