import { useCallback, useEffect, useMemo, useRef } from 'react'

import { queryOptions, useQueries, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'

import { useDataSource } from '@/contexts/DataSourceContext'
import { useNow } from '@/hooks/useNow'
import { mergeScores } from '@/lib/liveScores'
import { buildLiveTable } from '@/lib/liveTable'
import { loadMatchdays, withMatchdays, type MatchdayIndex } from '@/lib/matchdays'
import { parseSeasonStartYear, seasonStartYear } from '@/lib/season'
import { tableMismatches } from '@/lib/tableConsistency'
import * as football from '@/services/footballData'
import { queryKeys, staleTimes } from '@/services/queryKeys'
import type { LeagueId, LeagueSummary, Match, Player, Squad, Team } from '@/services/types'

import { useToday, useTodayScores } from './scores'

/** Query option builders: shared by hooks and route prefetching. */
export const footballQueries = {
  summary: (leagueId: LeagueId | undefined, season: string) =>
    queryOptions<LeagueSummary>({
      queryKey: queryKeys.football.summary(leagueId, season),
      queryFn: () => football.getLeagueSummary({ leagueId, season }),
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
      queryFn: () => loadMatchdays(leagueId!, parseSeasonStartYear(season) ?? seasonStartYear()),
      enabled: Boolean(leagueId),
      staleTime: staleTimes.matchdays,
      // Optional extra: without it rounds are labelled by their dates.
      retry: false,
      // Part of the build, so there is nothing to save in the browser.
      meta: { silent: true, persist: false },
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

/** Reloads a league past the in-memory caches; `tableOnly` leaves the season list alone. */
export function refreshLeague(queryClient: QueryClient, leagueId: LeagueId, season: string, { tableOnly = false } = {}): Promise<unknown> {
  football.forgetLeague(leagueId, { tableOnly })
  if (tableOnly) return queryClient.invalidateQueries({ queryKey: queryKeys.football.summary(leagueId, season) })
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: queryKeys.football.league(leagueId, season), predicate: (query) => query.queryKey[3] !== 'matchdays' }),
    queryClient.invalidateQueries({ queryKey: ['scores', leagueId] }),
  ])
}

/** While table and results disagree, the table is asked for again this often … */
const CATCH_UP_MS = 60_000
/** … but not forever: a lasting difference is a problem of the feed. */
const CATCH_UP_TRIES = 20

/** Automatic reloads of one league, shared by every component that shows it. */
interface LeagueReloads {
  /** Mounted components waiting for the table to catch up. */
  waiting: number
  timer: number | undefined
  lastCatchUp: number
  /** The day whose midnight reload has been made. */
  day: string | undefined
}

const reloadsByClient = new WeakMap<QueryClient, Map<string, LeagueReloads>>()

function leagueReloads(queryClient: QueryClient, leagueId: LeagueId, season: string): LeagueReloads {
  const leagues = reloadsByClient.get(queryClient) ?? new Map<string, LeagueReloads>()
  reloadsByClient.set(queryClient, leagues)
  const key = `${leagueId}|${season}`
  const reloads = leagues.get(key) ?? { waiting: 0, timer: undefined, lastCatchUp: 0, day: undefined }
  leagues.set(key, reloads)
  return reloads
}

/**
 * Reloads the table every minute until the returned function is called. More
 * callers for the same league join the running timer instead of adding one.
 */
function catchUpTable(queryClient: QueryClient, leagueId: LeagueId, season: string): () => void {
  const reloads = leagueReloads(queryClient, leagueId, season)
  reloads.waiting += 1
  if (reloads.waiting === 1) {
    let tries = 0
    const reload = () => {
      if (document.visibilityState !== 'hidden') {
        tries += 1
        reloads.lastCatchUp = Date.now()
        void refreshLeague(queryClient, leagueId, season, { tableOnly: true })
      }
      if (tries < CATCH_UP_TRIES) reloads.timer = window.setTimeout(reload, CATCH_UP_MS)
    }
    // At once, unless the page shown before has just asked.
    reloads.timer = window.setTimeout(reload, Math.max(0, reloads.lastCatchUp + CATCH_UP_MS - Date.now()))
  }
  return () => {
    reloads.waiting -= 1
    if (reloads.waiting === 0) window.clearTimeout(reloads.timer)
  }
}

/** For the refresh buttons: reloads the given leagues now. */
export function useRefreshLeagues(leagueIds: LeagueId[]) {
  const { season } = useDataSource()
  const queryClient = useQueryClient()
  return useCallback(() => leagueIds.forEach((leagueId) => void refreshLeague(queryClient, leagueId, season)), [leagueIds, queryClient, season])
}

export function useLeagueSummary(leagueId: LeagueId | undefined) {
  const { season } = useDataSource()
  return useQuery(footballQueries.summary(leagueId, season))
}

/**
 * The season's matches with today's scores on top. Matchday numbers join in
 * when their (slower) source has answered.
 */
export function useMatches(leagueId: LeagueId | undefined) {
  const { season } = useDataSource()
  const queryClient = useQueryClient()
  const { data: matchdays } = useQuery(footballQueries.matchdays(leagueId, season))
  const { data: scores } = useTodayScores(leagueId)

  // After midnight yesterday's scores are no longer on top: load them into the season list.
  const today = useToday()
  const shownDay = useRef(today)
  useEffect(() => {
    if (!leagueId || shownDay.current === today) return
    shownDay.current = today
    const reloads = leagueReloads(queryClient, leagueId, season)
    if (reloads.day === today) return
    reloads.day = today
    void refreshLeague(queryClient, leagueId, season)
  }, [leagueId, queryClient, season, today])

  return useQuery({
    ...footballQueries.matches(leagueId, season),
    select: useCallback((matches: Match[]) => withMatchdays(mergeScores(matches, scores?.matches), matchdays), [matchdays, scores]),
  })
}

/**
 * Everything the league table shows: the official rows with form, the live
 * version while matches are running, and clubs whose results are not in the
 * table yet. A final whistle makes table and results disagree, which reloads
 * the table (and the scorers with it) until the provider has caught up.
 */
export function useLeagueTable(leagueId: LeagueId | undefined) {
  const { season } = useDataSource()
  const queryClient = useQueryClient()
  const summary = useLeagueSummary(leagueId)
  const matchesQuery = useMatches(leagueId)
  const matches = matchesQuery.data
  const now = useNow()
  const rows = summary.data?.standings
  const official = useMemo(() => football.withRecentForm(rows ?? [], matches), [rows, matches])
  const live = useMemo(() => buildLiveTable(official, matches, now), [official, matches, now])
  const mismatches = useMemo(() => tableMismatches(official, matches), [official, matches])

  const behind = mismatches.length > 0
  useEffect(() => {
    if (!leagueId || !behind) return
    return catchUpTable(queryClient, leagueId, season)
  }, [behind, leagueId, queryClient, season])

  return { summary, matches, matchesQuery, official, live, mismatches }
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
  const query = useMatches(teamId ? leagueId : undefined)
  const data = useMemo(
    () => query.data?.filter((match) => match.homeTeam.id === teamId || match.awayTeam.id === teamId),
    [query.data, teamId],
  )
  return { ...query, data }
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
      failed: leagueIds.filter((_, index) => results[index]?.isError),
      isFetching: results.some((result) => result.isFetching),
      servedStale: results.some((result) => result.data?.servedStale),
      // The oldest table decides how old the whole list is.
      fetchedAt: results.flatMap((result) => result.data?.lastUpdated ?? []).sort()[0],
      refetch: () => results.forEach((result) => void result.refetch()),
    }),
  })
}
