/** Details of single clubs and players that only their own pages and the comparison need. */
import { queryOptions, useQuery } from '@tanstack/react-query'

import { useDataSource } from '@/contexts/DataSourceContext'
import { getPlayerLog } from '@/services/espn/playerLog'
import { getPreviousSeason } from '@/services/espn/previousSeason'
import { queryKeys, staleTimes } from '@/services/queryKeys'
import type { LeagueId } from '@/services/types'

// Both report failures in place, and neither belongs in the small browser storage.
const meta = { silent: true, persist: false }

export const playerLogQuery = (leagueId: LeagueId | undefined, season: string, playerId: string | undefined) =>
  queryOptions({
    queryKey: queryKeys.football.playerLog(leagueId, season, playerId),
    queryFn: () => getPlayerLog(leagueId!, playerId!),
    enabled: Boolean(leagueId && playerId),
    staleTime: staleTimes.schedule,
    meta,
  })

export function usePlayerLog(leagueId: LeagueId | undefined, playerId: string | undefined) {
  const { season } = useDataSource()
  return useQuery(playerLogQuery(leagueId, season, playerId))
}

/** `data` is null for clubs that were not in this league last season. */
export function usePreviousSeason(leagueId: LeagueId | undefined, teamId: string | undefined) {
  const { season } = useDataSource()
  return useQuery({
    queryKey: queryKeys.previousSeason(leagueId, season, teamId),
    queryFn: () => getPreviousSeason(leagueId!, teamId!),
    enabled: Boolean(leagueId && teamId),
    staleTime: staleTimes.matchdays,
    meta,
  })
}
