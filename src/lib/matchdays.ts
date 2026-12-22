import type { Match } from '@/services/types'

import { pairClubs } from './clubMatching'

/** Matchday numbers from football-data.org, keyed by that source's own club ids. */
export interface MatchdayIndex {
  clubs: Array<{ id: string; names: string[] }>
  /** `[homeId, awayId, matchday]` for every fixture of the season. */
  fixtures: Array<[string, string, number]>
}

/**
 * Adds matchday numbers to ESPN's matches, which carry none. In a double
 * round-robin every home/away pairing happens once, so the two clubs identify
 * the fixture whatever its date: a rescheduled game keeps its matchday.
 */
export function withMatchdays(matches: Match[], index: MatchdayIndex | undefined): Match[] {
  if (!index || matches.every((match) => match.matchday > 0)) return matches
  const teams = new Map(matches.flatMap((match) => [match.homeTeam, match.awayTeam]).map((team) => [team.id, team]))
  const { pairs } = pairClubs(
    [...teams.values()].map((team) => ({ id: team.id, names: [team.name] })),
    index.clubs,
  )
  const idBySource = new Map(pairs.map(({ left, right }) => [right.id, left.id]))
  const matchdayByPairing = new Map(index.fixtures.map(([home, away, matchday]) => [`${idBySource.get(home)}|${idBySource.get(away)}`, matchday]))
  return matches.map((match) =>
    match.matchday > 0 ? match : { ...match, matchday: matchdayByPairing.get(`${match.homeTeam.id}|${match.awayTeam.id}`) ?? 0 },
  )
}
