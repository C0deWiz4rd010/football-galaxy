import type { Match, Standing } from '@/services/types'

import type { TableRow } from './buildTable'
import { tableFromMatches } from './liveTable'

/** Goals (home, away) a person entered, per match id. */
export type Tips = Record<string, [number, number]>

export const MAX_GOALS = 19
const SEPARATOR = '_'

const isScore = (value: unknown): value is number => Number.isInteger(value) && (value as number) >= 0 && (value as number) <= MAX_GOALS

/** Keeps what still makes sense: known matches without a result and valid scores. */
export function validTips(tips: unknown, open: Match[]): Tips {
  if (!tips || typeof tips !== 'object') return {}
  const ids = new Set(open.map((match) => match.id))
  return Object.fromEntries(
    Object.entries(tips as Record<string, unknown>).flatMap(([id, score]) =>
      ids.has(id) && Array.isArray(score) && score.length === 2 && isScore(score[0]) && isScore(score[1]) ? [[id, [score[0], score[1]]] as [string, [number, number]]] : [],
    ),
  )
}

/** Matches still to be played, by date. A pairing that already has a result is not open, even if an old entry remains. */
export function openMatches(matches: Match[]): Match[] {
  const pairing = (match: Match) => `${match.homeTeam.id}-${match.awayTeam.id}`
  const settled = new Set(matches.filter((match) => match.status === 'FINISHED').map(pairing))
  const seen = new Set<string>()
  return [...matches]
    .sort((a, b) => Number(a.status === 'POSTPONED') - Number(b.status === 'POSTPONED') || a.utcDate.localeCompare(b.utcDate))
    .filter((match) => {
      const key = pairing(match)
      if (settled.has(key) || seen.has(key)) return false
      seen.add(key)
      return true
    })
    .sort((a, b) => a.utcDate.localeCompare(b.utcDate))
}

/** Compact text for a link: match id in base 36, then both scores, e.g. "6nahcn.2.1". */
export function encodeTips(tips: Tips): string {
  return Object.entries(tips)
    .filter(([id]) => /^\d+$/.test(id))
    .map(([id, [home, away]]) => `${Number(id).toString(36)}.${home}.${away}`)
    .join(SEPARATOR)
}

export function decodeTips(text: string): Tips {
  return Object.fromEntries(
    text.split(SEPARATOR).flatMap((part) => {
      const found = /^([0-9a-z]{1,10})\.(\d{1,2})\.(\d{1,2})$/.exec(part)
      return found ? [[String(parseInt(found[1]!, 36)), [Number(found[2]), Number(found[3])]] as [string, [number, number]]] : []
    }),
  )
}

/** The table if the open matches end as entered; matches without an entry do not count. */
export function simulatedTable(standings: Standing[], matches: Match[], tips: Tips): TableRow[] | null {
  const open = new Set(openMatches(matches).map((match) => match.id))
  const assumed = matches.map((match): Match => {
    if (match.status === 'FINISHED') return match
    const tip = open.has(match.id) ? tips[match.id] : undefined
    return tip ? { ...match, status: 'FINISHED', homeScore: tip[0], awayScore: tip[1] } : { ...match, status: 'SCHEDULED' }
  })
  const table = tableFromMatches(standings, assumed, ['FINISHED'])
  return table ? [...table.values()] : null
}

export interface GoalOutlook {
  /**
   * safe: reached whatever happens; impossible: out of reach whatever happens;
   * open: neither follows from the points alone.
   */
  state: 'safe' | 'impossible' | 'open'
  /** Matches the club still has to play. */
  remaining: number
  /** Points that are enough whatever the others do; undefined when even winning every match guarantees nothing. */
  pointsNeeded?: number
}

/**
 * Can the club finish among the first `places`? Works with points only: a rival
 * level on points counts as ahead for "safe" and as behind for "impossible",
 * so both statements hold whatever the tiebreakers say.
 */
export function goalOutlook(standings: Standing[], matches: Match[], teamId: string, places: number): GoalOutlook | null {
  const club = standings.find((row) => row.team.id === teamId)
  if (!club) return null
  const season = 2 * (standings.length - 1)
  const left = (row: Standing) => Math.max(0, season - row.played)
  const remaining = left(club)
  const best = club.points + 3 * remaining
  const rivals = standings.filter((row) => row !== club)
  const highest = rivals.map((row) => row.points + 3 * left(row)).sort((a, b) => b - a)

  if (rivals.filter((row) => row.points > best).length >= places) return { state: 'impossible', remaining }
  // The strongest rival that must stay behind.
  const threat = highest[places - 1]
  if (threat === undefined || threat < club.points) return { state: 'safe', remaining, pointsNeeded: 0 }

  const pointsNeeded = threat + 1 - club.points
  if (pointsNeeded <= 3 * remaining) return { state: 'open', remaining, pointsNeeded }
  // Winning every match also takes points from the rivals still to be met.
  const open = openMatches(matches)
  const meetings = (rival: string) =>
    open.filter((match) => [match.homeTeam.id, match.awayTeam.id].includes(teamId) && [match.homeTeam.id, match.awayTeam.id].includes(rival)).length
  const afterWins = rivals.map((row) => row.points + 3 * (left(row) - Math.min(left(row), meetings(row.team.id)))).sort((a, b) => b - a)[places - 1]!
  return { state: 'open', remaining, pointsNeeded: afterWins < best ? 3 * remaining : undefined }
}

export interface SeasonGoal {
  key: 'title' | 'europe' | 'survival'
  /** Finishing among this many clubs reaches the goal. */
  places: number
}

/** The goals of a league from its current zones; European places can still shift. */
export function seasonGoals(total: number, zoneAt: (position: number) => string | undefined): SeasonGoal[] {
  const goals: SeasonGoal[] = [{ key: 'title', places: 1 }]
  const european = new Set(['ucl', 'ucl-q', 'uel', 'uecl'])
  let europe = 0
  while (europe < total && european.has(zoneAt(europe + 1) ?? '')) europe += 1
  if (europe) goals.push({ key: 'europe', places: europe })
  let safe = total
  while (safe > 0 && ['rel', 'playoff'].includes(zoneAt(safe) ?? '')) safe -= 1
  if (safe < total) goals.push({ key: 'survival', places: safe })
  return goals
}
