/** Places the starting eleven on a pitch from ESPN's position codes. */
import type { Lineup, LineupPlayer } from '@/services/types'

/** Distance from the own goal, by the code without its side ("CD-L" → "CD"). */
const DEPTH: Record<string, number> = {
  G: 0,
  RB: 1, LB: 1, CD: 1, CB: 1, SW: 2, RWB: 2, LWB: 2, DM: 2,
  RM: 3, LM: 3, CM: 3, M: 3,
  AM: 4,
  CF: 5, RCF: 5, LCF: 5, RF: 5, LF: 5, RW: 5, LW: 5,
  F: 6, S: 6, ST: 6,
}

/** Left to right as seen by the team attacking: -2 is the left touchline. */
function lateral(code: string): number {
  if (code.endsWith('-L')) return -1
  if (code.endsWith('-R')) return 1
  if (code === 'LCF') return -1
  if (code === 'RCF') return 1
  if (code.startsWith('L')) return -2
  if (code.startsWith('R')) return 2
  return 0
}

/**
 * Rows from the goalkeeper to the attack, each from left to right. Null when
 * formation and players do not fit together: then a list is honest, a pitch
 * with invented places is not.
 */
export function formationRows(lineup: Lineup): LineupPlayer[][] | null {
  const lines = lineup.formation?.split('-').map(Number) ?? []
  const outfield = lines.reduce((sum, count) => sum + count, 0)
  if (outfield !== 10 || !lines.every((count) => count > 0) || lineup.starters.length !== 11) return null
  const placed = lineup.starters.map((player) => {
    const code = player.position ?? ''
    return { player, depth: DEPTH[code.split('-')[0]!], side: lateral(code) }
  })
  if (placed.some(({ depth }) => depth === undefined)) return null
  placed.sort((a, b) => a.depth! - b.depth!)
  if (placed[0]!.depth !== 0 || placed[1]!.depth === 0) return null

  const rows: LineupPlayer[][] = []
  let start = 0
  for (const count of [1, ...lines]) {
    const row = placed.slice(start, start + count).sort((a, b) => a.side - b.side)
    rows.push(row.map(({ player }) => player))
    start += count
  }
  return rows
}
