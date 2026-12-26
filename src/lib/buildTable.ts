import type { LeagueId } from '../services/types'

/**
 * A league table computed from match results. Used to cross-check the feed's
 * table and, later, for every view the feed does not offer (home/away, live,
 * past matchdays, simulations).
 *
 * No runtime imports: scripts/verify-live-data.mjs loads this file directly.
 */

export interface TableResult {
  homeId: string
  awayId: string
  homeScore: number
  awayScore: number
}

export interface TableRow {
  teamId: string
  /** 1…n; clubs the rules cannot separate still get consecutive places. */
  position: number
  played: number
  won: number
  drawn: number
  lost: number
  goalsFor: number
  goalsAgainst: number
  goalDifference: number
  points: number
}

type Criterion = 'goalDifference' | 'goalsFor' | 'won' | 'h2hPoints' | 'h2hGoalDifference'

/**
 * Order among clubs level on points. Criteria beyond these (away goals,
 * fair play, play-offs) are decided so rarely that they are not modelled.
 */
const TIEBREAKERS: Record<LeagueId, Criterion[]> = {
  'premier-league': ['goalDifference', 'goalsFor'],
  bundesliga: ['goalDifference', 'goalsFor', 'h2hPoints', 'h2hGoalDifference'],
  'la-liga': ['h2hPoints', 'h2hGoalDifference', 'goalDifference', 'goalsFor'],
  'serie-a': ['h2hPoints', 'h2hGoalDifference', 'goalDifference', 'goalsFor'],
  'ligue-1': ['goalDifference', 'h2hPoints', 'h2hGoalDifference', 'goalsFor', 'won'],
}

type Totals = Omit<TableRow, 'position'>

function totals(teamIds: Iterable<string>, results: TableResult[], counts?: BuildTableOptions['counts']): Map<string, Totals> {
  const rows = new Map<string, Totals>()
  for (const teamId of teamIds) {
    rows.set(teamId, { teamId, played: 0, won: 0, drawn: 0, lost: 0, goalsFor: 0, goalsAgainst: 0, goalDifference: 0, points: 0 })
  }
  const add = (row: Totals, scored: number, conceded: number) => {
    row.played += 1
    row.goalsFor += scored
    row.goalsAgainst += conceded
    row.goalDifference += scored - conceded
    if (scored > conceded) {
      row.won += 1
      row.points += 3
    } else if (scored === conceded) {
      row.drawn += 1
      row.points += 1
    } else {
      row.lost += 1
    }
  }
  for (const result of results) {
    const home = rows.get(result.homeId)
    const away = rows.get(result.awayId)
    if (!home || !away) continue
    if (!counts || counts(result, result.homeId)) add(home, result.homeScore, result.awayScore)
    if (!counts || counts(result, result.awayId)) add(away, result.awayScore, result.homeScore)
  }
  return rows
}

/** Sorts clubs that are level on points by the league's criteria. */
function breakTie(leagueId: LeagueId, tied: Totals[], results: TableResult[]): Totals[] {
  const ids = new Set(tied.map((row) => row.teamId))
  const direct = results.filter((result) => ids.has(result.homeId) && ids.has(result.awayId))
  // Head-to-head only counts once every tied club has met every other twice;
  // before that the table falls back to the overall numbers.
  const directComplete = direct.length === tied.length * (tied.length - 1)
  const h2h = totals(ids, direct)
  const valueOf = (row: Totals, criterion: Criterion): number => {
    if (criterion === 'h2hPoints') return directComplete ? h2h.get(row.teamId)!.points : 0
    if (criterion === 'h2hGoalDifference') return directComplete ? h2h.get(row.teamId)!.goalDifference : 0
    return row[criterion]
  }
  return [...tied].sort((a, b) => {
    for (const criterion of TIEBREAKERS[leagueId]) {
      const difference = valueOf(b, criterion) - valueOf(a, criterion)
      if (difference) return difference
    }
    return 0
  })
}

export interface BuildTableOptions {
  /** Points taken away by the league, as positive numbers per club. */
  deductions?: ReadonlyMap<string, number>
  /**
   * Limits which results count for a club (home table, last five …). Such a
   * table has no direct comparison: clubs level on points go by goals.
   */
  counts?: (result: TableResult, teamId: string) => boolean
}

/** `teamIds` lists every club, so clubs without a match still appear. */
export function buildTable(leagueId: LeagueId, teamIds: string[], results: TableResult[], options: BuildTableOptions = {}): TableRow[] {
  const rows = [...totals(teamIds, results, options.counts).values()]
  for (const row of rows) row.points -= options.deductions?.get(row.teamId) ?? 0

  const byPoints = new Map<number, Totals[]>()
  for (const row of rows) byPoints.set(row.points, [...(byPoints.get(row.points) ?? []), row])
  return [...byPoints.entries()]
    .sort(([a], [b]) => b - a)
    .flatMap(([, tied]) => (tied.length > 1 ? breakTie(leagueId, tied, options.counts ? [] : results) : tied))
    .map((row, index) => ({ ...row, position: index + 1 }))
}
