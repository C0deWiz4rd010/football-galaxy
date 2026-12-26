import type { LeagueId, Match } from '@/services/types'

/** The matchday of every pairing of a season, keyed `homeId-awayId`. */
export type MatchdayIndex = Record<string, number>

/** Written by scripts/update-season-data.mjs once per season. */
interface MatchdayFile {
  /** Starting year. */
  season: number
  /** Pairings of ESPN club ids, one list per matchday. */
  rounds: string[][]
}

const files = import.meta.glob<MatchdayFile>('../data/matchdays/*.json', { import: 'default' })

/** Empty without a file for this season: rounds are then labelled by their dates. */
export async function loadMatchdays(leagueId: LeagueId, seasonStart: number): Promise<MatchdayIndex> {
  const file = await files[`../data/matchdays/${leagueId}.json`]?.()
  if (file?.season !== seasonStart) return {}
  return Object.fromEntries(file.rounds.flatMap((pairings, index) => pairings.map((pairing) => [pairing, index + 1])))
}

/**
 * Adds matchday numbers to ESPN's matches, which carry none. In a double
 * round-robin every home/away pairing happens once, so the two clubs identify
 * the fixture whatever its date: a rescheduled game keeps its matchday.
 */
export function withMatchdays(matches: Match[], index: MatchdayIndex | undefined): Match[] {
  if (!index) return matches
  return matches.map((match) => (match.matchday > 0 ? match : { ...match, matchday: index[`${match.homeTeam.id}-${match.awayTeam.id}`] ?? 0 }))
}
