import type { Match, Standing } from '@/services/types'

import type { TableRow } from './buildTable'
import { tableFromMatches } from './liveTable'
import { groupMatchweeks } from './matchweeks'
import { isFinished } from './tableScopes'

export interface JourneyStep {
  id: string
  /** Official number; undefined when rounds are only clusters of dates. */
  matchday?: number
  start: string
  end: string
  /** The table after this round, best club first. */
  table: TableRow[]
  /** Matches of other rounds that were played since the step before. */
  catchUps: Match[]
}

/**
 * The table after every round played so far. A result counts from the day it
 * was really played, so a postponed match shows up in a later step than its
 * matchday number says. The last step holds every result. Null when table and
 * matches use different club ids.
 */
export function seasonJourney(standings: Standing[], matches: Match[] | undefined): JourneyStep[] | null {
  const finished = (matches ?? []).filter(isFinished)
  if (!matches || !finished.length) return null
  const rounds = groupMatchweeks(matches)
  // Rounds that began: the main block has at least one result.
  const played = rounds.filter((round) => round.matches.some((match) => isFinished(match) && match.utcDate >= round.start && match.utcDate <= round.end))
  played.sort((a, b) => a.end.localeCompare(b.end))

  const steps: JourneyStep[] = []
  let previous = -Infinity
  for (const [index, round] of played.entries()) {
    const until = index === played.length - 1 ? Infinity : Date.parse(round.end)
    const counted = finished.filter((match) => Date.parse(match.utcDate) <= until)
    // Every club must appear, also those without a result so far.
    const table = tableFromMatches(standings, [...counted, ...matches.filter((match) => !isFinished(match) || !counted.includes(match)).map((match) => ({ ...match, status: 'SCHEDULED' as const }))], ['FINISHED'])
    if (!table) return null
    const own = new Set(round.matches)
    steps.push({
      id: round.id,
      matchday: round.matchday,
      start: round.start,
      end: round.end,
      table: [...table.values()],
      catchUps: round.matchday ? counted.filter((match) => Date.parse(match.utcDate) > previous && !own.has(match) && match.matchday < round.matchday!) : [],
    })
    previous = until
  }
  return steps.length ? steps : null
}
