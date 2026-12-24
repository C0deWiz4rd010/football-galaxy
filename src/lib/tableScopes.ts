import type { Match, Standing } from '@/services/types'

import { buildTable, type TableResult } from './buildTable'

/** Views of the table besides the whole season. */
export const TABLE_SCOPES = ['total', 'home', 'away', 'last5', 'first', 'second'] as const
export type TableScope = (typeof TABLE_SCOPES)[number]

type Scored = Match & { homeScore: number; awayScore: number }

export const isFinished = (match: Match): match is Scored => match.status === 'FINISHED' && match.homeScore !== undefined && match.awayScore !== undefined

export const toResult = (match: Scored): TableResult => ({
  homeId: match.homeTeam.id,
  awayId: match.awayTeam.id,
  homeScore: match.homeScore,
  awayScore: match.awayScore,
})

/** The halves of the season need official matchday numbers for every result. */
export function availableScopes(standings: Standing[], matches: Match[] | undefined): TableScope[] {
  const finished = (matches ?? []).filter(isFinished)
  const ids = new Set(matches?.flatMap((match) => [match.homeTeam.id, match.awayTeam.id]))
  if (!finished.length || !standings.length || !standings.every((row) => ids.has(row.team.id))) return ['total']
  const half = standings.length - 1
  const numbered = finished.every((match) => match.matchday > 0)
  return TABLE_SCOPES.filter((scope) => {
    if (scope === 'first') return numbered
    if (scope === 'second') return numbered && finished.some((match) => match.matchday > half)
    return true
  })
}

/**
 * The table of one scope, from finished matches only. Zones and point
 * deductions belong to the whole season and are left out.
 */
export function scopedStandings(standings: Standing[], matches: Match[], scope: Exclude<TableScope, 'total'>): Standing[] {
  const half = standings.length - 1
  const finished = matches
    .filter(isFinished)
    .filter((match) => (scope === 'first' ? match.matchday <= half : scope === 'second' ? match.matchday > half : true))
    .sort((a, b) => a.utcDate.localeCompare(b.utcDate))
  const results = finished.map(toResult)

  const lastFive = new Map<string, Set<TableResult>>()
  if (scope === 'last5') {
    for (const { team } of standings) {
      lastFive.set(team.id, new Set(results.filter((result) => result.homeId === team.id || result.awayId === team.id).slice(-5)))
    }
  }
  const counts = (result: TableResult, teamId: string) => {
    if (scope === 'home') return result.homeId === teamId
    if (scope === 'away') return result.awayId === teamId
    if (scope === 'last5') return Boolean(lastFive.get(teamId)?.has(result))
    return true
  }
  const rows = buildTable(standings[0]!.leagueId, standings.map((row) => row.team.id), results, { counts })
  const byId = new Map(standings.map((row) => [row.team.id, row]))
  return rows.map((row) => ({ ...byId.get(row.teamId)!, ...row, zone: undefined, deduction: undefined }))
}

/** A club's last five results (latest first) and next three matches. */
export function clubMatches(matches: Match[], teamId: string): { last: Match[]; next: Match[] } {
  const own = matches.filter((match) => match.homeTeam.id === teamId || match.awayTeam.id === teamId).sort((a, b) => a.utcDate.localeCompare(b.utcDate))
  return {
    last: own.filter(isFinished).slice(-5).reverse(),
    next: own.filter((match) => match.status === 'LIVE' || match.status === 'SCHEDULED').slice(0, 3),
  }
}
