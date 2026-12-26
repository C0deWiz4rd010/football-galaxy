import type { Match, Standing } from '@/services/types'

import type { TableRow } from './buildTable'
import { tableFromMatches } from './liveTable'
import { tableMismatches } from './tableConsistency'

export interface TableChange {
  before: TableRow
  after: TableRow
}

/**
 * What one match did to the places of its two clubs: the table of all results
 * up to its kick-off, without and with this match. Null while the results do
 * not explain the official table (then a place computed from them could be
 * wrong) or when the match has no score.
 */
export function tableImpact(standings: Standing[], matches: Match[] | undefined, match: Match): { home: TableChange; away: TableChange } | null {
  const counts = (match.status === 'FINISHED' || match.status === 'LIVE') && match.homeScore !== undefined && match.awayScore !== undefined
  if (!counts || !matches?.length || tableMismatches(standings, matches).length) return null
  const earlier = matches.filter((other) => other.id !== match.id && other.status === 'FINISHED' && other.utcDate <= match.utcDate)
  // On the first match day there is no table yet to compare with.
  if (!earlier.length) return null
  const before = tableFromMatches(standings, earlier, ['FINISHED'])
  const after = tableFromMatches(standings, [...earlier, match], ['FINISHED', 'LIVE'])
  const changeOf = (teamId: string) => {
    const rows = { before: before?.get(teamId), after: after?.get(teamId) }
    return rows.before && rows.after ? { before: rows.before, after: rows.after } : null
  }
  const home = changeOf(match.homeTeam.id)
  const away = changeOf(match.awayTeam.id)
  return home && away ? { home, away } : null
}
