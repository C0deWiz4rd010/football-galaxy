import type { Match, Standing } from '@/services/types'

import { localDayKey } from './matches'
import { type Followed, isFollowed, matchDaysAround } from './today'

/**
 * The match of the day: a running match first; otherwise today's, else those
 * of the next match day, else of the last one. Among these a followed match
 * leads, then the one whose clubs stand highest in the table.
 */
export function featuredMatch(matches: Match[], standings: Standing[], followed: Followed, now: number): Match | undefined {
  const today = localDayKey(new Date(now).toISOString())
  const open = matches.filter((match) => match.status !== 'POSTPONED')
  const on = (day: string | undefined) => open.filter((match) => localDayKey(match.utcDate) === day)
  const { previous, next } = matchDaysAround(open, today)
  const pool = [open.filter((match) => match.status === 'LIVE'), on(today), on(next), on(previous)].find((group) => group.length) ?? []

  const places = new Map(standings.map((row) => [row.team.id, row.position]))
  const placeOf = (teamId: string) => places.get(teamId) ?? standings.length + 1
  const placeSum = (match: Match) => placeOf(match.homeTeam.id) + placeOf(match.awayTeam.id)
  return [...pool].sort(
    (a, b) => Number(isFollowed(b, followed)) - Number(isFollowed(a, followed)) || placeSum(a) - placeSum(b) || a.utcDate.localeCompare(b.utcDate),
  )[0]
}
