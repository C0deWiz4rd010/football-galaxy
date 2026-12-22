import type { LeagueId, Match, Standing } from '@/services/types'

import { buildTable } from './buildTable'

/**
 * Clubs whose table row disagrees with the finished matches we show next to
 * it. Right after a final whistle one feed is briefly ahead of the other; the
 * page says so instead of presenting two truths.
 */
export function tableMismatches(leagueId: LeagueId, standings: Standing[], matches: Match[] | undefined): Standing[] {
  if (!matches?.length || !standings.length) return []
  const ids = new Set(matches.flatMap((match) => [match.homeTeam.id, match.awayTeam.id]))
  // Table and matches from different sources use different ids: not comparable.
  if (!standings.every((row) => ids.has(row.team.id))) return []

  const computed = new Map(
    buildTable(
      leagueId,
      standings.map((row) => row.team.id),
      matches.flatMap((match) =>
        match.status === 'FINISHED' && match.homeScore !== undefined && match.awayScore !== undefined
          ? [{ homeId: match.homeTeam.id, awayId: match.awayTeam.id, homeScore: match.homeScore, awayScore: match.awayScore }]
          : [],
      ),
      { deductions: new Map(standings.map((row) => [row.team.id, row.deduction ?? 0])) },
    ).map((row) => [row.teamId, row]),
  )
  return standings.filter((row) => {
    const own = computed.get(row.team.id)!
    return own.played !== row.played || own.points !== row.points || own.goalsFor !== row.goalsFor || own.goalsAgainst !== row.goalsAgainst
  })
}
