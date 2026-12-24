import type { CupStage, Match } from '@/services/types'

export interface Matchweek {
  id: string
  /** Official number; undefined when the round is only a cluster of dates. */
  matchday?: number
  /** Knockout round of a cup. */
  stage?: CupStage
  /** First and last kick-off of the round's main block (postponed games excluded). */
  start: string
  end: string
  matches: Match[]
}

/** Matches more than this far apart belong to different rounds. */
const ROUND_GAP_MS = 40 * 60 * 60 * 1000
/** A game this far from its round's median date was brought forward or made up. */
const ROUND_SPAN_MS = 4 * 24 * 60 * 60 * 1000

const byDate = (a: Match, b: Match) => a.utcDate.localeCompare(b.utcDate)

function byMatchday(matches: Match[]): Matchweek[] {
  const rounds = new Map<number, Match[]>()
  for (const match of matches) rounds.set(match.matchday, [...(rounds.get(match.matchday) ?? []), match])
  return [...rounds.entries()]
    .sort(([a], [b]) => a - b)
    .map(([matchday, round]) => {
      const median = Date.parse(round[Math.floor(round.length / 2)]!.utcDate)
      const main = round.filter((match) => Math.abs(Date.parse(match.utcDate) - median) <= ROUND_SPAN_MS)
      return { id: `matchday-${matchday}`, matchday, start: main[0]!.utcDate, end: main.at(-1)!.utcDate, matches: round }
    })
}

/** Without matchday numbers, rounds are matches close together in time. */
function byCluster(matches: Match[]): Matchweek[] {
  const weeks: Matchweek[] = []
  let previous = -Infinity
  for (const match of matches) {
    const time = Date.parse(match.utcDate)
    const current = weeks[weeks.length - 1]
    if (!current || time - previous > ROUND_GAP_MS) {
      weeks.push({ id: match.utcDate, start: match.utcDate, end: match.utcDate, matches: [match] })
    } else {
      current.matches.push(match)
      current.end = match.utcDate
    }
    previous = time
  }
  return weeks
}

/** Groups a season's matches into official matchdays, or date clusters when any number is missing. */
export function groupMatchweeks(matches: Match[]): Matchweek[] {
  const sorted = [...matches].sort(byDate)
  return sorted.every((match) => match.matchday > 0) ? byMatchday(sorted) : byCluster(sorted)
}

/** The round to open first: the one in progress or next up, else the latest. */
export function currentMatchweekIndex(weeks: Matchweek[], now = Date.now()): number {
  const index = weeks.findIndex((week) => week.matches.some((match) => match.status !== 'FINISHED') && Date.parse(week.end) >= now - ROUND_GAP_MS)
  return index >= 0 ? index : weeks.length - 1
}
