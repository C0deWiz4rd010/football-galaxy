import { useCallback, useEffect, useMemo, useRef } from 'react'

import { queryOptions, useQueries, useQuery, useQueryClient, type UseQueryResult } from '@tanstack/react-query'

import { useDataSource } from '@/contexts/DataSourceContext'
import { cups } from '@/lib/competitions'
import { isCupTableBehind, withClubLeagues } from '@/lib/cups'
import { leagues } from '@/lib/leagues'
import { mergeScores } from '@/lib/liveScores'
import { getClubCupMatches, getCupMatches, getCupTable, getLeagueClubIds } from '@/services/espn/cups'
import { queryKeys, staleTimes } from '@/services/queryKeys'
import type { CupId, CupTable, LeagueId, Match } from '@/services/types'

import { useToday, useTodayScores } from './scores'

/** How often the table is asked for again while results are missing in it … */
const CATCH_UP_MS = 60_000
/** … and how long after a kick-off that is worth it. */
const CATCH_UP_UNTIL_MS = 5 * 3_600_000

export const cupQueries = {
  table: (cupId: CupId | undefined, season: string) =>
    queryOptions<CupTable>({
      queryKey: queryKeys.cup.table(cupId, season),
      queryFn: () => getCupTable(cupId!),
      enabled: Boolean(cupId),
      staleTime: staleTimes.table,
      // The pages report failures themselves.
      meta: { silent: true },
    }),
  matches: (cupId: CupId | undefined, season: string) =>
    queryOptions<Match[]>({
      queryKey: queryKeys.cup.matches(cupId, season),
      queryFn: () => getCupMatches(cupId!),
      enabled: Boolean(cupId),
      staleTime: staleTimes.schedule,
      meta: { silent: true, persist: false },
    }),
  club: (cupId: CupId | undefined, season: string, clubId: string | undefined) =>
    queryOptions<Match[]>({
      queryKey: queryKeys.cup.club(cupId, season, clubId),
      queryFn: () => getClubCupMatches(cupId!, clubId!),
      enabled: Boolean(cupId && clubId),
      staleTime: staleTimes.schedule,
      meta: { silent: true, persist: false },
    }),
  leagueClubs: (leagueId: LeagueId, season: string) =>
    queryOptions<string[]>({
      queryKey: queryKeys.leagueClubs(leagueId, season),
      queryFn: () => getLeagueClubIds(leagueId),
      staleTime: staleTimes.clubMetadata,
      meta: { silent: true },
    }),
}

const combineClubLeagues = (results: Array<UseQueryResult<string[]>>): ReadonlyMap<string, LeagueId> =>
  new Map(results.flatMap(({ data }, index) => (data ?? []).map((id) => [id, leagues[index]!.id] as const)))

/** The league of every club that has a page here. A league that fails only costs its links. */
export function useClubLeagues(enabled = true): ReadonlyMap<string, LeagueId> {
  const { season } = useDataSource()
  return useQueries({
    queries: leagues.map((league) => ({ ...cupQueries.leagueClubs(league.id, season), enabled })),
    combine: combineClubLeagues,
  })
}

const hasRecentKickoff = (matches: Match[]) => matches.some((match) => match.status === 'FINISHED' && Date.now() - Date.parse(match.utcDate) < CATCH_UP_UNTIL_MS)

/** After midnight yesterday's scores are no longer on top: load them into the lists and the table. */
function useCupDayChange(cupId: CupId | undefined) {
  const queryClient = useQueryClient()
  const today = useToday()
  const shownDay = useRef(today)
  useEffect(() => {
    if (shownDay.current === today) return
    shownDay.current = today
    if (cupId) void queryClient.invalidateQueries({ queryKey: ['cup', cupId] })
  }, [cupId, queryClient, today])
}

/** The table of the league phase, with links for the clubs of the five leagues. */
export function useCupTable(cupId: CupId | undefined, enabled = true) {
  const { season } = useDataSource()
  const { data: scores } = useTodayScores(enabled ? cupId : undefined)
  const leagueOf = useClubLeagues(Boolean(cupId) && enabled)
  const queryClient = useQueryClient()
  const today = scores?.matches
  const query = useQuery({
    ...cupQueries.table(cupId, season),
    enabled: Boolean(cupId) && enabled,
    refetchInterval: ({ state }) => {
      if (!today?.length || !state.data) return false
      // A final whistle changes the table; before that it stays as it is.
      if (today.some((match) => match.status === 'LIVE')) return CATCH_UP_MS
      if (!hasRecentKickoff(today)) return false
      // The table counts the whole season, so all results are needed to compare.
      // Without them (match centre) it is asked for until the window closes.
      const allMatches = queryClient.getQueryData<Match[]>(queryKeys.cup.matches(cupId, season))
      return !allMatches || isCupTableBehind(state.data.standings, mergeScores(allMatches, today)) ? CATCH_UP_MS : false
    },
  })
  const standings = useMemo(() => query.data && withClubLeagues(query.data.standings, leagueOf), [query.data, leagueOf])
  return { ...query, standings }
}

/** All matches of a cup with today's scores on top. */
export function useCupMatches(cupId: CupId) {
  const { season } = useDataSource()
  const { data: scores } = useTodayScores(cupId)
  useCupDayChange(cupId)
  return useQuery({
    ...cupQueries.matches(cupId, season),
    select: useCallback((matches: Match[]) => mergeScores(matches, scores?.matches), [scores]),
  })
}

/**
 * The European season of one club: which cup, its place and its matches.
 * The three tables tell the cup, so only that cup's schedule is loaded.
 * League form never contains these matches.
 */
export function useClubCup(clubId: string | undefined) {
  const { season } = useDataSource()
  const tables = useQueries({ queries: cups.map((cup) => ({ ...cupQueries.table(cup.id, season), enabled: Boolean(clubId) })) })
  const index = tables.findIndex(({ data }) => data?.standings.some((row) => row.club.id === clubId))
  const cup = cups[index]
  const matchesQuery = useQuery(cupQueries.club(cup?.id, season, clubId))
  const { data: scores } = useTodayScores(cup?.id)
  useCupDayChange(cup?.id)
  const matches = useMemo(() => matchesQuery.data && mergeScores(matchesQuery.data, scores?.matches), [matchesQuery.data, scores])
  return {
    cup,
    standing: tables[index]?.data?.standings.find((row) => row.club.id === clubId),
    matches,
    /** Neither the cups nor the club's matches could be loaded completely. */
    isError: cup ? matchesQuery.isError && !matches : tables.some((table) => table.isError && !table.data),
    refetch: () => {
      if (cup) void matchesQuery.refetch()
      else tables.forEach((table) => table.isError && void table.refetch())
    },
  }
}
