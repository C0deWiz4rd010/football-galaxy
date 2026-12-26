import type { Match, Standing } from '@/services/types'

import { sameRecord, tableFromMatches } from './liveTable'

/**
 * Clubs whose table row disagrees with the matches we show next to it. Right
 * after a final whistle one feed is briefly ahead of the other; the page says
 * so instead of presenting two truths. A row that already includes a running
 * match is not a contradiction.
 */
export function tableMismatches(standings: Standing[], matches: Match[] | undefined): Standing[] {
  const finished = tableFromMatches(standings, matches, ['FINISHED'])
  const running = tableFromMatches(standings, matches, ['FINISHED', 'LIVE'])
  if (!finished || !running) return []
  return standings.filter((row) => ![finished, running].some((table) => sameRecord(row, table.get(row.team.id)!)))
}
